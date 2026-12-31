// The same line calls two different functions.
struct Animal {
    virtual auto legs() -> int {
        return 0;
    }
};

struct Dog : Animal {
    auto legs() -> int override {
        return 4;
    }
};

struct Bird : Animal {
    auto legs() -> int override {
        return 2;
    }
};

auto count(Animal& animal) -> int {
    return animal.legs();
}

auto main() -> int {
    Dog rex{};
    Bird tweety{};
    return count(rex) + count(tweety);
}
