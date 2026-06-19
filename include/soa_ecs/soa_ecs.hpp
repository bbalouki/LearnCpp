#pragma once

#include <algorithm>
#include <bitset>
#include <cassert>
#include <cmath>
#include <concepts>
#include <future>
#include <limits>
#include <ranges>
#include <tuple>
#include <type_traits>
#include <vector>

namespace sstd {  // Standard Structured Tools & Data

// ============================================================================
// 1. Stable Addressing & Core Metadata Types
// ============================================================================

struct row_id {
    uint32_t index      = 0;
    uint32_t generation = 0;

    constexpr bool operator==(const row_id&) const = default;
};

// Compile-time check for uniqueness in the type pack
template <typename... Types>
struct is_unique;

template <>
struct is_unique<> {
    static constexpr bool value = true;
};

template <typename T, typename... Rest>
struct is_unique<T, Rest...> {
    static constexpr bool value = (!std::is_same_v<T, Rest> && ...) && is_unique<Rest...>::value;
};

// Template helper to locate a type inside a tuple
template <typename T, typename Tuple>
struct index_of;

template <typename T, typename... Types>
struct index_of<T, std::tuple<Types...>> {
    static constexpr size_t value = []() {
        if constexpr (sizeof...(Types) == 0) {
            return 0;
        } else {
            constexpr bool matches[] = {std::is_same_v<T, Types>...};
            for (size_t i = 0; i < sizeof...(Types); ++i) {
                if (matches[i])
                    return i;
            }
            return sizeof...(Types);
        }
    }();
    static_assert(
        sizeof...(Types) > 0, "soa_table must contain at least one registered column type."
    );
    static_assert(
        value < sizeof...(Types), "The requested type is not a registered column in this soa_table."
    );
};

// ============================================================================
// 2. High-Performance Compression & Quantization Utilities
// ============================================================================

// Generic float-to-integer quantizer (e.g., fractional pricing, asset percentages)
template <
    typename StorageType = uint16_t,
    int    MinM1000      = 0,
    int    MaxM1000      = 1000000,
    size_t Bits          = 16>
struct quantized_float {
    StorageType quantized_value = 0;

    static constexpr double      Min    = MinM1000 / 1000.0;
    static constexpr double      Max    = MaxM1000 / 1000.0;
    static constexpr StorageType MaxVal = (1ULL << Bits) - 1;

    constexpr quantized_float() = default;
    constexpr quantized_float(double val) { set(val); }

    constexpr void set(double val) {
        double clamped  = std::clamp(val, Min, Max);
        quantized_value = static_cast<StorageType>(((clamped - Min) / (Max - Min)) * MaxVal);
    }

    constexpr double get() const {
        return Min + (static_cast<double>(quantized_value) / MaxVal) * (Max - Min);
    }

    constexpr                  operator double() const { return get(); }
    constexpr quantized_float& operator=(double val) {
        set(val);
        return *this;
    }
};

// Multiplexes multiple values inside a single backing integer
template <typename ContainerType, typename ValueType, size_t Offset, size_t Bits>
struct packed_bits {
    static constexpr ContainerType Mask = ((1ULL << Bits) - 1) << Offset;

    static constexpr void set(ContainerType& container, ValueType value) {
        container &= ~Mask;
        container |= (static_cast<ContainerType>(value) << Offset) & Mask;
    }

    static constexpr ValueType get(ContainerType container) {
        return static_cast<ValueType>((container & Mask) >> Offset);
    }
};

// Stores incremental differences rather than absolute values
template <typename T = double, typename DeltaType = int16_t, int ScaleM1000 = 10>
class delta_value {
   private:
    T                       m_value;
    static constexpr double Scale = ScaleM1000 / 1000.0;

   public:
    delta_value(T initial = T {}) : m_value(initial) {}

    void apply_delta(DeltaType dx) { m_value += static_cast<T>(dx) * Scale; }

    DeltaType get_delta(T new_value) const {
        T diff = new_value - m_value;
        return static_cast<DeltaType>(std::round(diff / Scale));
    }

    T get() const { return m_value; }
      operator T() const { return get(); }
};

// Multi-bit mask helper to track dirty flags for optimized updates
template <typename EnumType, typename MaskType = uint32_t>
class dirty_mask {
   private:
    MaskType m_mask = 0;

   public:
    void     mark_dirty(EnumType flag) { m_mask |= static_cast<MaskType>(flag); }
    void     clear_dirty(EnumType flag) { m_mask &= ~static_cast<MaskType>(flag); }
    bool     is_dirty(EnumType flag) const { return (m_mask & static_cast<MaskType>(flag)) != 0; }
    bool     is_any_dirty() const { return m_mask != 0; }
    void     reset() { m_mask = 0; }
    MaskType get_mask() const { return m_mask; }
};

// ============================================================================
// 3. column_vector Storage (Sparse Set Representation)
// ============================================================================

template <typename T>
class column_vector {
   private:
    std::vector<int32_t>     m_sparse;
    std::vector<uint32_t>    m_dense;  // Dense index -> row_id index mapping
    std::vector<T>           m_data;   // Contiguous block of homogeneous column data
    static constexpr int32_t tombstone = -1;

   public:
    column_vector() = default;

    bool contains(uint32_t row_index) const {
        if (row_index >= m_sparse.size())
            return false;
        return m_sparse[row_index] != tombstone;
    }

    T& get(uint32_t row_index) {
        assert(contains(row_index) && "Out of bounds sparse column reference.");
        return m_data[m_sparse[row_index]];
    }

    const T& get(uint32_t row_index) const {
        assert(contains(row_index) && "Out of bounds sparse column reference.");
        return m_data[m_sparse[row_index]];
    }

    template <typename... Args>
    T& emplace(uint32_t row_index, Args&&... args) {
        if (row_index >= m_sparse.size()) {
            m_sparse.resize(row_index + 1, tombstone);
        }
        if (m_sparse[row_index] != tombstone) {
            uint32_t dense_idx = m_sparse[row_index];
            m_data[dense_idx]  = T(std::forward<Args>(args)...);
            return m_data[dense_idx];
        }

        m_sparse[row_index] = static_cast<int32_t>(m_dense.size());
        m_dense.push_back(row_index);
        m_data.emplace_back(std::forward<Args>(args)...);
        return m_data.back();
    }

    void remove(uint32_t row_index) {
        if (!contains(row_index))
            return;

        int32_t  dense_idx      = m_sparse[row_index];
        uint32_t last_row_index = m_dense.back();

        // Transactional Swap-and-Pop Deletion
        std::swap(m_data[dense_idx], m_data.back());
        std::swap(m_dense[dense_idx], m_dense.back());

        m_sparse[last_row_index] = dense_idx;
        m_sparse[row_index]      = tombstone;

        m_data.pop_back();
        m_dense.pop_back();
    }

    // Aligns this vector to match a globally sorted index list
    void sort(const std::vector<uint32_t>& sorted_rows) {
        std::vector<T>        new_data;
        std::vector<uint32_t> new_dense;
        new_data.reserve(m_data.size());
        new_dense.reserve(m_dense.size());

        for (uint32_t r : sorted_rows) {
            if (contains(r)) {
                new_data.push_back(std::move(get(r)));
                new_dense.push_back(r);
            }
        }

        std::fill(m_sparse.begin(), m_sparse.end(), tombstone);
        for (size_t i = 0; i < new_dense.size(); ++i) {
            m_sparse[new_dense[i]] = static_cast<int32_t>(i);
        }

        m_data  = std::move(new_data);
        m_dense = std::move(new_dense);
    }

    size_t                       size() const { return m_dense.size(); }
    const std::vector<uint32_t>& get_dense() const { return m_dense; }
    std::vector<T>&              get_raw_data() { return m_data; }
    const std::vector<T>&        get_raw_data() const { return m_data; }
};

// ============================================================================
// 4. Relational Columnar Container (soa_table)
// ============================================================================

template <typename... Columns>
class soa_table {
   public:
    static_assert(
        is_unique<Columns...>::value,
        "All registered columns in an soa_table must have unique types."
    );
    using Signature = std::bitset<sizeof...(Columns)>;

    struct RowMeta {
        uint32_t  generation = 0;
        Signature signature  = 0;
        bool      alive      = false;
    };

   private:
    std::vector<RowMeta>  m_rows;
    uint32_t              m_next_free_slot = -1;
    std::vector<uint32_t> m_free_links;  // Implicit free list mapping recycled indices

    std::tuple<column_vector<Columns>...> m_pools;

   public:
    soa_table() = default;

    // Proactively allocates capacity across all vectors to prevent growth spikes
    void reserve(size_t capacity) {
        m_rows.reserve(capacity);
        m_free_links.reserve(capacity);
        auto reserve_column = [capacity](auto& pool) { pool.get_raw_data().reserve(capacity); };
        (reserve_column(std::get<column_vector<Columns>>(m_pools)), ...);
    }

    row_id insert() {
        uint32_t index = 0;
        if (m_next_free_slot != static_cast<uint32_t>(-1)) {
            index               = m_next_free_slot;
            m_next_free_slot    = m_free_links[index];
            m_rows[index].alive = true;
            m_rows[index].signature.reset();
        } else {
            index = static_cast<uint32_t>(m_rows.size());
            m_rows.push_back({.generation = 0, .signature = 0, .alive = true});
            m_free_links.push_back(-1);
        }
        return row_id {index, m_rows[index].generation};
    }

    bool is_valid(row_id id) const {
        if (id.index >= m_rows.size())
            return false;
        const auto& meta = m_rows[id.index];
        return meta.alive && meta.generation == id.generation;
    }

    void erase(row_id id) {
        if (!is_valid(id))
            return;
        uint32_t index = id.index;

        // Strip components from all internal column vectors
        auto clear_row_from_pool = [this, index]<typename T>() {
            auto& pool = std::get<column_vector<T>>(m_pools);
            if (pool.contains(index)) {
                pool.remove(index);
            }
        };
        (clear_row_from_pool.template operator()<Columns>(), ...);

        m_rows[index].alive = false;
        m_rows[index].generation++;  // Protects against ABA problems
        m_rows[index].signature.reset();

        m_free_links[index] = m_next_free_slot;
        m_next_free_slot    = index;
    }

    template <typename T, typename... Args>
    T& assign(row_id id, Args&&... args) {
        assert(is_valid(id) && "Attempting to allocate column values on an invalid row ID.");
        uint32_t index = id.index;

        auto& pool = std::get<column_vector<T>>(m_pools);
        T&    val  = pool.emplace(index, std::forward<Args>(args)...);

        constexpr size_t column_bit = index_of<T, std::tuple<Columns...>>::value;
        m_rows[index].signature.set(column_bit);
        return val;
    }

    template <typename T>
    void unassign(row_id id) {
        if (!is_valid(id))
            return;
        uint32_t index = id.index;

        auto& pool = std::get<column_vector<T>>(m_pools);
        pool.remove(index);

        constexpr size_t column_bit = index_of<T, std::tuple<Columns...>>::value;
        m_rows[index].signature.reset(column_bit);
    }

    template <typename T>
    bool contains(row_id id) const {
        if (!is_valid(id))
            return false;
        constexpr size_t column_bit = index_of<T, std::tuple<Columns...>>::value;
        return m_rows[id.index].signature.test(column_bit);
    }

    template <typename T>
    T& get(row_id id) {
        assert(contains<T>(id) && "Target row does not populate this column.");
        return std::get<column_vector<T>>(m_pools).get(id.index);
    }

    template <typename T>
    const T& get(row_id id) const {
        assert(contains<T>(id) && "Target row does not populate this column.");
        return std::get<column_vector<T>>(m_pools).get(id.index);
    }

    // ============================================================================
    // C++20 Range Join Query Engine (select<...>)
    // ============================================================================
    template <typename... ReqColumns>
    auto select() {
        static_assert(
            sizeof...(ReqColumns) > 0, "Must provide at least one column type for projection."
        );
        static_assert(
            (index_of<ReqColumns, std::tuple<Columns...>>::value < sizeof...(Columns) && ...),
            "One or more requested select fields are not registered inside the soa_table schema."
        );

        Signature mask;
        ((mask.set(index_of<ReqColumns, std::tuple<Columns...>>::value)), ...);

        // Dynamically locate the smallest populated column to drive iteration
        auto get_pool_ptr = [this]<typename T>() { return &std::get<column_vector<T>>(m_pools); };

        size_t                       min_size     = std::numeric_limits<size_t>::max();
        const std::vector<uint32_t>* driver_dense = nullptr;

        auto evaluate_driver = [&](auto* pool) {
            if (pool->size() < min_size) {
                min_size     = pool->size();
                driver_dense = &pool->get_dense();
            }
        };

        (evaluate_driver(get_pool_ptr.template operator()<ReqColumns>()), ...);
        assert(driver_dense != nullptr);

        // Filter: Bitmask signature validation avoids pipeline stalls
        auto filter_func = [this, mask](uint32_t row_index) -> bool {
            if (row_index >= m_rows.size() || !m_rows[row_index].alive)
                return false;
            const auto& row_sig = m_rows[row_index].signature;
            return (row_sig & mask) == mask;
        };

        // Transform: Restructures elements into standard reference tuples
        auto transform_func = [this](uint32_t row_index) {
            row_id id {row_index, m_rows[row_index].generation};
            return std::tuple<row_id, ReqColumns&...> {
                id, std::get<column_vector<ReqColumns>>(m_pools).get(row_index)...
            };
        };

        return *driver_dense | std::views::filter(std::move(filter_func)) |
               std::views::transform(std::move(transform_func));
    }

    // ============================================================================
    // Parallel Permutation Sorting Mechanics
    // ============================================================================

    // Sorts the entire database table physically based on a single master column
    template <typename T, typename Compare>
    void sort_by_column(Compare&& comp) {
        auto&       pool  = std::get<column_vector<T>>(m_pools);
        const auto& dense = pool.get_dense();

        std::vector<uint32_t> sorted_rows = dense;
        std::sort(sorted_rows.begin(), sorted_rows.end(), [&](uint32_t a, uint32_t b) {
            return comp(pool.get(a), pool.get(b));
        });

        auto apply_sort = [this, &sorted_rows]<typename CompType>() {
            std::get<column_vector<CompType>>(m_pools).sort(sorted_rows);
        };
        (apply_sort.template operator()<Columns>(), ...);
    }

    // Launches isolated threads to sort different columns concurrently
    template <typename T, typename Compare>
    void sort_by_column_parallel(Compare&& comp) {
        auto&       pool  = std::get<column_vector<T>>(m_pools);
        const auto& dense = pool.get_dense();

        std::vector<uint32_t> sorted_rows = dense;
        std::sort(sorted_rows.begin(), sorted_rows.end(), [&](uint32_t a, uint32_t b) {
            return comp(pool.get(a), pool.get(b));
        });

        std::vector<std::future<void>> futures;
        auto                           sort_async = [&sorted_rows](auto* pool_ptr) {
            return std::async(std::launch::async, [pool_ptr, &sorted_rows]() {
                pool_ptr->sort(sorted_rows);
            });
        };

        auto launch_tasks = [&]<typename... CompTypes>(std::tuple<column_vector<CompTypes>...>&) {
            (futures.push_back(sort_async(&std::get<column_vector<CompTypes>>(m_pools))), ...);
        };
        launch_tasks(m_pools);

        for (auto& fut : futures) {
            fut.wait();
        }
    }
};

// ============================================================================
// 5. Generic Row Proxy Handle
// ============================================================================

template <typename... RegisteredColumns>
struct row_handle {
    row_id                           id;
    soa_table<RegisteredColumns...>* table = nullptr;

    bool is_valid() const { return table && table->is_valid(id); }

    template <typename T, typename... Args>
    T& assign(Args&&... args) {
        return table->template assign<T>(id, std::forward<Args>(args)...);
    }

    template <typename T>
    void unassign() {
        table->template unassign<T>(id);
    }

    template <typename T>
    bool contains() const {
        return table->template contains<T>(id);
    }

    template <typename T>
    T& get() {
        return table->template get<T>(id);
    }

    template <typename T>
    const T& get() const {
        return table->template get<T>(id);
    }

    void erase() {
        if (is_valid()) {
            table->erase(id);
        }
    }
};

}  // namespace sstd
