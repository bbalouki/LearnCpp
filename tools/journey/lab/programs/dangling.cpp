// BROKEN: the address outlives the variable.
auto make_number() -> int* {
    int number{42};
    int* where{&number};
    return where;
}

auto other_work() -> int {
    int noise{-1};
    return noise;
}

auto main() -> int {
    int* lost{make_number()};
    int before{*lost};
    other_work();
    int after{*lost};
    return before - after;
}
