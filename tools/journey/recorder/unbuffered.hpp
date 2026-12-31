#pragma once
#include <cstdio>

// Without a buffer every character is visible at the moment it is printed.
namespace journey_detail {
inline const int journey_unbuffered{std::setvbuf(stdout, nullptr, _IONBF, 0)};
}
