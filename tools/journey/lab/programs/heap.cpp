// Memory that you ask for, and must give back.
auto main() -> int {
    int* scores{new int[3]{70, 80, 90}};
    scores[1] = 85;
    int best{scores[2]};
    delete[] scores;
    return best;
}
