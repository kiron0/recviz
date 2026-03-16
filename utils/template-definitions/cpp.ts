import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const CPP_CUSTOM_BOILERPLATE = `int my_recursion(int n) {
  if (n <= 0) {
    return 0;
  }

  return my_recursion(n - 1) + n;
}`

export const CPP_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `int fibonacci(int n) {
  if (n == 0 || n == 1) {
    return n;
  }

  return fibonacci(n - 1) + fibonacci(n - 2);
}`,
  },
  factorial: {
    code: `int factorial(int n) {
  if (n <= 1) {
    return 1;
  }

  return n * factorial(n - 1);
}`,
  },
  binomialCoefficient: {
    code: `int binomial(int n, int k) {
  if (k == 0 || k == n) {
    return 1;
  }

  return binomial(n - 1, k - 1) + binomial(n - 1, k);
}`,
  },
  subsetSum: {
    code: `const std::vector<int> subset_sum_values = {1, 3, 4, 5, 2, 10};

int subsetSum(int i, int s) {
  if (s == 0) {
    return 1;
  }
  if (i == static_cast<int>(subset_sum_values.size()) || s < 0) {
    return 0;
  }

  return subsetSum(i + 1, s) + subsetSum(i + 1, s - subset_sum_values[i]);
}`,
  },
  zeroOneKnapsack: {
    code: `const std::vector<int> knapsack_values = {100, 70, 50, 10};
const std::vector<int> knapsack_weights = {10, 4, 6, 12};

int knapsack(int i, int s) {
  if (s < 0) {
    return -1000000000;
  }
  if (i == static_cast<int>(knapsack_values.size())) {
    return 0;
  }

  int skip = knapsack(i + 1, s);
  int take = knapsack_values[i] + knapsack(i + 1, s - knapsack_weights[i]);
  return skip > take ? skip : take;
}`,
  },
  coinChange: {
    code: `const std::vector<int> coin_change_values = {1, 3, 4, 5};

int coinChange(int v) {
  if (v == 0) {
    return 0;
  }
  if (v < 0) {
    return 1000000000;
  }

  int best = 1000000000;
  for (int coin : coin_change_values) {
    int candidate = 1 + coinChange(v - coin);
    if (candidate < best) {
      best = candidate;
    }
  }

  return best;
}`,
  },
  longestCommonSubsequence: {
    code: `const std::string lcsA = "AGTB";
const std::string lcsB = "GTXAB";

int lcs(int i, int j) {
  if (i == static_cast<int>(lcsA.size()) || j == static_cast<int>(lcsB.size())) {
    return 0;
  }
  if (lcsA[i] == lcsB[j]) {
    return 1 + lcs(i + 1, j + 1);
  }

  int skipA = lcs(i + 1, j);
  int skipB = lcs(i, j + 1);
  return skipA > skipB ? skipA : skipB;
}`,
  },
  editDistance: {
    code: `const std::string editDistanceSource = "kitten";
const std::string editDistanceTarget = "sitting";

int editDistance(int i, int j) {
  if (i == static_cast<int>(editDistanceSource.size())) {
    return static_cast<int>(editDistanceTarget.size()) - j;
  }
  if (j == static_cast<int>(editDistanceTarget.size())) {
    return static_cast<int>(editDistanceSource.size()) - i;
  }
  if (editDistanceSource[i] == editDistanceTarget[j]) {
    return editDistance(i + 1, j + 1);
  }

  int removeCost = editDistance(i + 1, j);
  int insertCost = editDistance(i, j + 1);
  int replaceCost = editDistance(i + 1, j + 1);
  return 1 + std::min(removeCost, std::min(insertCost, replaceCost));
}`,
  },
  mergeSort: {
    code: `std::vector<int> mergeSortValues = {9, 4, 7, 3, 1, 8, 2, 6, 5};
std::vector<int> mergeSortBuffer(mergeSortValues.size());

static void mergeSortCombine(int left, int mid, int right);
static std::string mergeSortSlice(int left, int right);

std::string mergeSort(int left, int right) {
  if (left >= right) {
    return mergeSortSlice(left, right);
  }

  int mid = left + (right - left) / 2;
  mergeSort(left, mid);
  mergeSort(mid + 1, right);
  mergeSortCombine(left, mid, right);
  return mergeSortSlice(left, right);
}

static void mergeSortCombine(int left, int mid, int right) {
  int i = left;
  int j = mid + 1;
  int writeIndex = left;

  while (i <= mid && j <= right) {
    if (mergeSortValues[i] <= mergeSortValues[j]) {
      mergeSortBuffer[writeIndex++] = mergeSortValues[i++];
    } else {
      mergeSortBuffer[writeIndex++] = mergeSortValues[j++];
    }
  }

  while (i <= mid) {
    mergeSortBuffer[writeIndex++] = mergeSortValues[i++];
  }

  while (j <= right) {
    mergeSortBuffer[writeIndex++] = mergeSortValues[j++];
  }

  for (int index = left; index <= right; index++) {
    mergeSortValues[index] = mergeSortBuffer[index];
  }
}

static std::string mergeSortSlice(int left, int right) {
  std::ostringstream stream;
  for (int index = left; index <= right; index++) {
    if (index > left) {
      stream << ",";
    }
    stream << mergeSortValues[index];
  }
  return stream.str();
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `const std::vector<std::vector<int>> dfsGraph = {
  {1, 2},
  {3, 4},
  {5},
  {},
  {},
  {},
};

std::string dfs(int node, int visitedMask) {
  std::string order = std::to_string(node);

  for (int neighbor : dfsGraph[node]) {
    if ((visitedMask & (1 << neighbor)) == 0) {
      order += "," + dfs(neighbor, visitedMask | (1 << neighbor));
    }
  }

  return order;
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `const int tspCities = 4;
const std::vector<std::vector<int>> tspAdjMat = {
  {0, 20, 42, 35},
  {20, 0, 30, 34},
  {42, 30, 0, 12},
  {35, 34, 12, 0},
};

int tsp(int u, int mask) {
  if (mask == (1 << tspCities) - 1) {
    return tspAdjMat[u][0];
  }

  int best = 1000000000;
  for (int v = 0; v < tspCities; v++) {
    if ((mask & (1 << v)) == 0) {
      best = std::min(best, tspAdjMat[u][v] + tsp(v, mask | (1 << v)));
    }
  }

  return best;
}`,
  },
  fastPower: {
    code: `int fastPower(int a, int n) {
  if (n == 0) {
    return 1;
  }
  if (n % 2 == 0) {
    return fastPower(a * a, n / 2);
  }

  return a * fastPower(a * a, (n - 1) / 2);
}`,
  },
  binarySearch: {
    code: `const std::vector<int> binarySearchValues = {1, 4, 7, 9, 12, 15, 19};

int binarySearch(int left, int right, int target) {
  if (left > right) {
    return -1;
  }

  int mid = left + (right - left) / 2;
  if (binarySearchValues[mid] == target) {
    return mid;
  }
  if (binarySearchValues[mid] > target) {
    return binarySearch(left, mid - 1, target);
  }

  return binarySearch(mid + 1, right, target);
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
