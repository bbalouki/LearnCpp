// Three fields, side by side.
struct Player {
    char grade;
    int score;
    short level;
};

auto main() -> int {
    Player hero{'A', 1200, 7};
    return hero.score + hero.level;
}
