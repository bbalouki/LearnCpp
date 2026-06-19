set(DSA_SOURCES
    algorithms.cpp
    datastructures.cpp
    patterns.cpp
)

foreach(SOURCE ${DSA_SOURCES})
    get_filename_component(EXE_NAME ${SOURCE} NAME_WE)
    add_executable(${EXE_NAME} ${SOURCE})
    target_compile_features(${EXE_NAME} PRIVATE cxx_std_23)
endforeach()
