CXX = g++ -g -Wall -pedantic -std=c++11
MAIN_BINARIES = $(basename $(wildcard *Main.cpp))
TEST_BINARIES = $(basename $(wildcard *Test.cpp))
HEADERS = $(wildcard *.h)
OBJECTS = $(addsuffix .o, $(basename $(filter-out %Main.cpp %Test.cpp, $(wildcard *.cpp))))
LIBRARIES =

.PRECIOUS: %.o
.SUFFIXES:
.PHONY: all compile test checkstyle wasm wasm-test

WASM_IMAGE = emscripten/emsdk:4.0.9
WASM_FLAGS = -O2 -std=c++17 -s MODULARIZE=1 -s EXPORT_NAME=createHashiModule \
	-s EXPORTED_FUNCTIONS='["_levelCount","_levelName"]' \
	-s EXPORTED_RUNTIME_METHODS='["cwrap"]' -s ALLOW_MEMORY_GROWTH=1

all: compile test checkstyle

wasm:
	mkdir -p wasm
	docker run --rm --user $(shell id -u):$(shell id -g) -v $(CURDIR):/src -w /src \
		$(WASM_IMAGE) em++ $(WASM_FLAGS) wasm_core.cpp -o wasm/hashi.js

wasm-test: wasm
	node --test tests/*.test.cjs

compile: $(MAIN_BINARIES) $(TEST_BINARIES)

test: $(TEST_BINARIES)
	for T in $(TEST_BINARIES); do ./$$T; done

checkstyle:
	python3 ../cpplint.py --repository=. *.h *.cpp

clean:
	rm -f *.o
	rm -f $(MAIN_BINARIES)
	rm -f $(TEST_BINARIES)
	rm -f *.plain

%Main: %Main.o $(OBJECTS)
	$(CXX) -o $@ $^ $(LIBRARIES) -lncurses

%Test: %Test.o $(OBJECTS)
	$(CXX) -o $@ $^ $(LIBRARIES) -lncurses -lgtest -lgtest_main -lpthread

%.o: %.cpp $(HEADERS)
	$(CXX) -c $<