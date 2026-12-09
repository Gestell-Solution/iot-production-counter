cmake_minimum_required(VERSION 3.22)

# Register every component at components/<layer>/<component>
file(GLOB _cmake_files "${CMAKE_CURRENT_LIST_DIR}/components/*/*/CMakeLists.txt")
foreach(f ${_cmake_files})
    get_filename_component(d ${f} DIRECTORY)
    list(APPEND EXTRA_COMPONENT_DIRS ${d})
endforeach()

include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(esp32-iot-smart-production-counter)
