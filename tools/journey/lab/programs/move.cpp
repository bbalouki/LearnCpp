#include <utility>

// Copying makes a second block. Moving only hands over the address.
class Photo {
   public:
    explicit Photo(int size) : m_size{size}, m_pixels{new char[size]{}} {
        m_pixels[0] = 'P';
    }
    Photo(const Photo& other) : m_size{other.m_size}, m_pixels{new char[other.m_size]{}} {
        for (int spot{0}; spot < m_size; ++spot) {
            m_pixels[spot] = other.m_pixels[spot];
        }
    }
    Photo(Photo&& other) noexcept : m_size{other.m_size}, m_pixels{other.m_pixels} {
        other.m_size = 0;
        other.m_pixels = nullptr;
    }
    auto operator=(const Photo&) -> Photo& = delete;
    auto operator=(Photo&&) -> Photo& = delete;
    ~Photo() {
        delete[] m_pixels;
    }

   private:
    int m_size{};
    char* m_pixels{};
};

auto main() -> int {
    Photo original{4};
    Photo copy{original};
    Photo moved{std::move(original)};
    return 0;
}
