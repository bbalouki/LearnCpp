// One function gets a copy, the other gets the address.
auto grow_copy(int size) -> void {
    size += 10;
}

auto grow_real(int& size) -> void {
    size += 10;
}

auto main() -> int {
    int plant{5};
    grow_copy(plant);
    grow_real(plant);
    return plant;
}
