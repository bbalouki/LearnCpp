// BROKEN: nobody gave total a first value.
auto leave_traces() -> void {
    int marks[6]{};
    for (int spot{0}; spot < 6; ++spot) {
        marks[spot] = 1000;
    }
}

auto add_up() -> int {
    int total;
    int bonus{5};
    for (int number{1}; number <= 3; ++number) {
        total += number;
    }
    return total + bonus;
}

auto main() -> int {
    leave_traces();
    int answer{add_up()};
    return answer;
}
