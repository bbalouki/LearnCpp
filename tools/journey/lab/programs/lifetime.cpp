// Objects end in the opposite order in which they began.
int open_doors{0};

struct Door {
    int number;
    explicit Door(int label) : number{label} {
        ++open_doors;
    }
    ~Door() {
        --open_doors;
    }
};

auto main() -> int {
    Door front{1};
    {
        Door cellar{2};
        Door safe{3};
    }
    Door garden{4};
    return open_doors;
}
