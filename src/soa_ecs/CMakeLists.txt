
add_executable(SoaTable soa_ecs.cpp)
target_compile_features(SoaTable PRIVATE cxx_std_23)
target_include_directories(SoaTable PRIVATE 
    ${PROJECT_SOURCE_DIR}/include
)
