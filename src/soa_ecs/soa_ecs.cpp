#include "soa_ecs.hpp"

#include <iostream>
#include <print>
#include <string>

// ============================================================================
// Schema Definitions (Tag classes / structs help keep duplicate raw types unique)
// ============================================================================

// 1. Finance Domain Tags
struct CashFlow {
    double value = 0.0;
};
struct AccountID {
    uint64_t uid = 0;
};
struct AssetRisk {
    sstd::quantized_float<uint8_t, 0, 100000, 8> scale;
};  // [0.0 to 100.0] risk scale

// 2. Physics Domain Tags
struct Mass {
    double kg = 0.0;
};
struct Velocity {
    double dx = 0.0;
    double dy = 0.0;
};
struct Position {
    double x = 0.0;
    double y = 0.0;
};

// 3. Metadata Tags
struct ObjectName {
    std::string val;
};

// Backing table representing a sparse columnar schema
using GlobalSoaTable =
    sstd::soa_table<CashFlow, AccountID, AssetRisk, Mass, Velocity, Position, ObjectName>;
using GlobalRowRef =
    sstd::row_handle<CashFlow, AccountID, AssetRisk, Mass, Velocity, Position, ObjectName>;

int main() {
    GlobalSoaTable database;
    database.reserve(50000);  // Reserve allocations ahead of execution loops

    auto insert_row = [&](GlobalSoaTable& db) -> GlobalRowRef { return {db.insert(), &db}; };

    std::println("================================================================");
    std::println(" 1. FINANCE SUB-SYSTEM: Portfolio Ledger Evaluation ");
    std::println("================================================================");

    auto transaction_a = insert_row(database);
    transaction_a.assign<AccountID>(99014522);
    transaction_a.assign<CashFlow>(1450000.50);
    transaction_a.assign<AssetRisk>(12.50);  // 12.5% risk metric
    transaction_a.assign<ObjectName>("High-Yield Corporate Bond Portfolio");

    auto transaction_b = insert_row(database);
    transaction_b.assign<AccountID>(88231011);
    transaction_b.assign<CashFlow>(-320000.00);
    transaction_b.assign<AssetRisk>(45.80);  // 45.8% risk metric
    transaction_b.assign<ObjectName>("Short-Selling Speculative Derivative Margin");

    // Process all rows containing cash flows and associated risk margins
    double net_balance = 0.0;
    for (auto [id, flow, risk, desc] : database.select<CashFlow, AssetRisk, ObjectName>()) {
        std::println(" [Ledger Row {}] {}", id.index, desc.val);
        std::println("   - Flow: ${} | Risk Factor: {}%", flow.value, risk.scale.get());
        net_balance += flow.value;
    }
    std::println(" -> System Net Projected Balance: ${}\n", net_balance);

    std::println("================================================================");
    std::println(" 2. PHYSICS SUB-SYSTEM: Rigid Body Simulation Step ");
    std::println("================================================================");

    // Adding dynamic properties to physical objects
    auto body_a = insert_row(database);
    body_a.assign<Mass>(1200.0);  // 1200 kg
    body_a.assign<Position>(0.0, 0.0);
    body_a.assign<Velocity>(1.5, -0.5);
    body_a.assign<ObjectName>("Dynamic Projectile A");

    auto body_b = insert_row(database);
    body_b.assign<Mass>(50.0);  // 50 kg
    body_b.assign<Position>(10.0, 50.0);
    body_b.assign<Velocity>(0.0, 9.81);
    body_b.assign<ObjectName>("Dynamic Projectile B");

    // Perform physics updates over rows that have Position, Velocity, and Mass
    // The query automatically targets 'Mass' as the driver since it has fewer instances than
    // 'Position'
    double dt = 0.016;  // 16ms timestep
    for (auto [id, pos, vel, mass, name] :
         database.select<Position, Velocity, Mass, ObjectName>()) {
        pos.x += vel.dx * dt;
        pos.y += vel.dy * dt;
        std::println(" [Physics Row {}] Updated '{}' ({}kg)", id.index, name.val, mass.kg);
        std::println("   - Coordinates: ({}, {})", pos.x, pos.y);
    }

    std::println("\n================================================================");
    std::println(" 3. DATA SCIENCE SUB-SYSTEM: Columnar Table Ordering ");
    std::println("================================================================");

    // Sort the entire database physically based on CashFlow values (from lowest to highest)
    database.sort_by_column<CashFlow>([](const CashFlow& lhs, const CashFlow& rhs) {
        return lhs.value < rhs.value;
    });

    std::println("Ledger Transactions ordered by CashFlow value:");
    for (auto [id, flow, desc] : database.select<CashFlow, ObjectName>()) {
        std::println(" - Transaction: ${} for [{}]", flow.value, desc.val);
    }

    std::println("\n================================================================");
    std::println(" 4. MEMORY RECYCLING & ABA PREVENTION (Stable Handles) ");
    std::println("================================================================");

    std::println("Erasing Projectile A reference...");
    body_a.erase();

    std::println(" - Checked: Projectile A Handle is valid? {}", body_a.is_valid() ? "Yes" : "No");

    std::println("Allocating a new transaction row to recycle the memory slot...");
    auto transaction_c = insert_row(database);
    transaction_c.assign<CashFlow>(10500.0);
    transaction_c.assign<ObjectName>("Recycled Micro-Loan Settlement");

    std::println(
        " - Recycled Slot Index: {}, Gen: {}", transaction_c.id.index, transaction_c.id.generation
    );
    std::println(
        " - Is stale body_a handle pointing to new data? {}", body_a.is_valid() ? "Yes" : "No"
    );

    return 0;
}
