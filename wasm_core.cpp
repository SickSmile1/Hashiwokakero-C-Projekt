#include <emscripten.h>

#include <algorithm>
#include <vector>

namespace {

struct Island {
  int x;
  int y;
  int target;
};

struct Bridge {
  int a;
  int b;
  int value;
};

struct Level {
  const char* name;
  int width;
  int height;
  std::vector<Island> islands;
};

const std::vector<Level>& levels() {
  static const std::vector<Level> kLevels = {
      {"First Bridge", 3, 3, {{0, 0, 1}, {0, 2, 1}}},
      {"Crossroads", 3, 3,
       {{0, 0, 2}, {0, 2, 2}, {2, 0, 1}, {2, 2, 1}}},
      {"Round Trip", 7, 7,
       {{0, 0, 2}, {0, 3, 2}, {0, 6, 3}, {3, 0, 3},
        {3, 6, 3}, {6, 0, 4}, {6, 3, 4}, {6, 6, 3}}},
  };
  return kLevels;
}

int current_level = 0;
std::vector<Bridge> bridges;

bool blocked(const Level& level, int a, int b) {
  const Island& from = level.islands[a];
  const Island& to = level.islands[b];
  for (size_t i = 0; i < level.islands.size(); ++i) {
    if (static_cast<int>(i) == a || static_cast<int>(i) == b) continue;
    const Island& other = level.islands[i];
    if (from.x == to.x && other.x == from.x &&
        other.y > std::min(from.y, to.y) && other.y < std::max(from.y, to.y)) {
      return true;
    }
    if (from.y == to.y && other.y == from.y &&
        other.x > std::min(from.x, to.x) && other.x < std::max(from.x, to.x)) {
      return true;
    }
  }
  return false;
}

}

extern "C" {

EMSCRIPTEN_KEEPALIVE int levelCount() {
  return static_cast<int>(levels().size());
}

EMSCRIPTEN_KEEPALIVE const char* levelName(int index) {
  return levels()[index].name;
}

EMSCRIPTEN_KEEPALIVE void loadLevel(int index) {
  current_level = index;
  const Level& level = levels()[current_level];
  bridges.clear();
  for (size_t a = 0; a < level.islands.size(); ++a) {
    for (size_t b = a + 1; b < level.islands.size(); ++b) {
      const Island& from = level.islands[a];
      const Island& to = level.islands[b];
      if ((from.x == to.x || from.y == to.y) &&
          !blocked(level, static_cast<int>(a), static_cast<int>(b))) {
        bridges.push_back({static_cast<int>(a), static_cast<int>(b), 0});
      }
    }
  }
}

EMSCRIPTEN_KEEPALIVE int islandCount() {
  return static_cast<int>(levels()[current_level].islands.size());
}

EMSCRIPTEN_KEEPALIVE int islandX(int index) {
  return levels()[current_level].islands[index].x;
}

EMSCRIPTEN_KEEPALIVE int islandY(int index) {
  return levels()[current_level].islands[index].y;
}

EMSCRIPTEN_KEEPALIVE int islandTarget(int index) {
  return levels()[current_level].islands[index].target;
}

EMSCRIPTEN_KEEPALIVE int bridgeCount() {
  return static_cast<int>(bridges.size());
}

EMSCRIPTEN_KEEPALIVE int bridgeA(int index) {
  return bridges[index].a;
}

EMSCRIPTEN_KEEPALIVE int bridgeB(int index) {
  return bridges[index].b;
}

EMSCRIPTEN_KEEPALIVE int bridgeValue(int index) {
  return bridges[index].value;
}

EMSCRIPTEN_KEEPALIVE int toggleBridge(int index) {
  bridges[index].value = (bridges[index].value + 1) % 3;
  return bridges[index].value;
}

EMSCRIPTEN_KEEPALIVE int isSolved() {
  const std::vector<Island>& islands = levels()[current_level].islands;
  std::vector<int> totals(islands.size(), 0);
  for (size_t i = 0; i < bridges.size(); ++i) {
    totals[bridges[i].a] += bridges[i].value;
    totals[bridges[i].b] += bridges[i].value;
  }
  for (size_t i = 0; i < islands.size(); ++i) {
    if (totals[i] != islands[i].target) return 0;
  }
  return 1;
}

}
