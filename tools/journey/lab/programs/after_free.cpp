// BROKEN: the memory is used after it was given back.
auto main() -> int {
    int* mine{new int{7}};
    delete mine;
    int* yours{new int{500}};
    *mine = 13;
    int surprise{*yours};
    delete yours;
    return surprise;
}
