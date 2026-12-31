// A ticket is cheaper for children and for groups.
auto main() -> int {
    int age{11};
    int people{4};
    int price{20};
    if (age < 12) {
        price = 10;
    } else {
        price = 20;
    }
    if (people >= 3 && price > 5) {
        price -= 2;
    }
    return price;
}
