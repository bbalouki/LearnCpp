// BROKEN: the loop writes one box too far.
auto main() -> int {
    int money{100};
    int boxes[4]{1, 2, 3, 4};
    for (int spot{0}; spot <= 4; ++spot) {
        boxes[spot] = 0;
    }
    return money;
}
