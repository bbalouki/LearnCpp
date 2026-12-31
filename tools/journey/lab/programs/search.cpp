// Look for a number, and stop as soon as it is found.
auto main() -> int {
    int numbers[6]{4, 8, 15, 16, 23, 42};
    int place{0};
    while (place < 6) {
        if (numbers[place] == 16) {
            break;
        }
        ++place;
    }
    return place;
}
