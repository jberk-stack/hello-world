cmake_minimum_required(VERSION 3.22)

# Universal binary so the plugin loads in Logic Pro on both Apple silicon and Intel Macs.
set(CMAKE_OSX_ARCHITECTURES "arm64;x86_64" CACHE STRING "")
set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "")

project(PhaseShifter VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

option(PHASER_BUILD_PLUGIN "Build the JUCE plugin (downloads JUCE)" ON)
option(PHASER_BUILD_TESTS "Build the standalone DSP tests" ON)

if(PHASER_BUILD_TESTS)
  enable_testing()
  add_executable(dsp_test test/dsp_test.cpp)
  target_compile_options(dsp_test PRIVATE $<$<CXX_COMPILER_ID:MSVC>:/W4> $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra>)
  add_test(NAME dsp_unit COMMAND dsp_test)
  find_program(NODE_EXECUTABLE node)
  if(NODE_EXECUTABLE)
    add_test(NAME dsp_js_parity COMMAND ${NODE_EXECUTABLE} ${CMAKE_CURRENT_SOURCE_DIR}/test/parity.mjs $<TARGET_FILE:dsp_test>)
  endif()
endif()

if(NOT PHASER_BUILD_PLUGIN)
  return()
endif()

include(FetchContent)
FetchContent_Declare(JUCE
  GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
  GIT_TAG 8.0.8
  GIT_SHALLOW ON)
FetchContent_MakeAvailable(JUCE)

set(PHASER_FORMATS VST3 Standalone)
if(APPLE)
  list(APPEND PHASER_FORMATS AU)
endif()

juce_add_plugin(PhaseShifter
  PRODUCT_NAME "Phase Shifter"
  COMPANY_NAME "PhaseShifter"
  BUNDLE_ID "com.phaseshifter.phaser"
  FORMATS ${PHASER_FORMATS}
  PLUGIN_MANUFACTURER_CODE Pdlb # at least one uppercase letter, or Apple treats it as reserved
  PLUGIN_CODE Phsr
  IS_SYNTH FALSE
  NEEDS_MIDI_INPUT FALSE
  NEEDS_MIDI_OUTPUT FALSE
  AU_MAIN_TYPE kAudioUnitType_Effect
  VST3_CATEGORIES Fx Modulation
  COPY_PLUGIN_AFTER_BUILD ${APPLE})

target_sources(PhaseShifter PRIVATE
  Source/PluginProcessor.cpp
  Source/PluginEditor.cpp)

target_compile_definitions(PhaseShifter PUBLIC
  JUCE_WEB_BROWSER=0
  JUCE_USE_CURL=0
  JUCE_VST3_CAN_REPLACE_VST2=0)

target_link_libraries(PhaseShifter
  PRIVATE
    juce::juce_audio_utils
  PUBLIC
    juce::juce_recommended_config_flags
    juce::juce_recommended_lto_flags
    juce::juce_recommended_warning_flags)

if(PHASER_BUILD_TESTS)
  juce_add_console_app(ProcessorTest PRODUCT_NAME "ProcessorTest")
  target_sources(ProcessorTest PRIVATE
    test/processor_test.cpp
    Source/PluginProcessor.cpp
    Source/PluginEditor.cpp)
  target_compile_definitions(ProcessorTest PRIVATE
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JucePlugin_Name="Phase Shifter"
    JUCE_STANDALONE_APPLICATION=1)
  target_link_libraries(ProcessorTest PRIVATE juce::juce_audio_utils juce::juce_recommended_config_flags)
  add_test(NAME processor_host_less COMMAND ProcessorTest)
endif()
