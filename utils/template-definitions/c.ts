import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const C_CUSTOM_BOILERPLATE = `int my_recursion(int n) {
  if (n <= 0) {
    return 0;
  }

  return my_recursion(n - 1) + n;
}`

export const C_TEMPLATE_OVERRIDES = {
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
    code: `static const int subset_sum_values[] = {1, 3, 4, 5, 2, 10};
static const int subset_sum_count =
  (int)(sizeof(subset_sum_values) / sizeof(subset_sum_values[0]));

int subsetSum(int i, int s) {
  if (s == 0) {
    return 1;
  }
  if (i == subset_sum_count || s < 0) {
    return 0;
  }

  return subsetSum(i + 1, s) + subsetSum(i + 1, s - subset_sum_values[i]);
}`,
  },
  zeroOneKnapsack: {
    code: `static const int knapsack_values[] = {100, 70, 50, 10};
static const int knapsack_weights[] = {10, 4, 6, 12};
static const int knapsack_count =
  (int)(sizeof(knapsack_values) / sizeof(knapsack_values[0]));

int knapsack(int i, int s) {
  if (s < 0) {
    return -1000000000;
  }
  if (i == knapsack_count) {
    return 0;
  }

  int skip = knapsack(i + 1, s);
  int take = knapsack_values[i] + knapsack(i + 1, s - knapsack_weights[i]);
  return skip > take ? skip : take;
}`,
  },
  coinChange: {
    code: `static const int coin_change_values[] = {1, 3, 4, 5};
static const int coin_change_count =
  (int)(sizeof(coin_change_values) / sizeof(coin_change_values[0]));

int coinChange(int v) {
  if (v == 0) {
    return 0;
  }
  if (v < 0) {
    return 1000000000;
  }

  int best = 1000000000;
  for (int index = 0; index < coin_change_count; index++) {
    int candidate = 1 + coinChange(v - coin_change_values[index]);
    if (candidate < best) {
      best = candidate;
    }
  }

  return best;
}`,
  },
  longestCommonSubsequence: {
    code: `static const char* lcs_a = "AGTB";
static const char* lcs_b = "GTXAB";

int lcs(int i, int j) {
  if (i == (int)strlen(lcs_a) || j == (int)strlen(lcs_b)) {
    return 0;
  }
  if (lcs_a[i] == lcs_b[j]) {
    return 1 + lcs(i + 1, j + 1);
  }

  int skip_a = lcs(i + 1, j);
  int skip_b = lcs(i, j + 1);
  return skip_a > skip_b ? skip_a : skip_b;
}`,
  },
  editDistance: {
    code: `static const char* edit_distance_source = "kitten";
static const char* edit_distance_target = "sitting";

int editDistance(int i, int j) {
  if (i == (int)strlen(edit_distance_source)) {
    return (int)strlen(edit_distance_target) - j;
  }
  if (j == (int)strlen(edit_distance_target)) {
    return (int)strlen(edit_distance_source) - i;
  }
  if (edit_distance_source[i] == edit_distance_target[j]) {
    return editDistance(i + 1, j + 1);
  }

  int remove_cost = editDistance(i + 1, j);
  int insert_cost = editDistance(i, j + 1);
  int replace_cost = editDistance(i + 1, j + 1);
  int best = remove_cost < insert_cost ? remove_cost : insert_cost;
  return 1 + (best < replace_cost ? best : replace_cost);
}`,
  },
  mergeSort: {
    code: `static int merge_sort_values[] = {9, 4, 7, 3, 1, 8, 2, 6, 5};
static int merge_sort_buffer[9];
static char merge_sort_buffers[32][128];
static int merge_sort_buffer_cursor = 0;

static void merge_sort_combine(int left, int mid, int right);
static const char* merge_sort_slice(int left, int right);

const char* mergeSort(int left, int right) {
  if (left >= right) {
    return merge_sort_slice(left, right);
  }

  int mid = left + (right - left) / 2;
  mergeSort(left, mid);
  mergeSort(mid + 1, right);
  merge_sort_combine(left, mid, right);
  return merge_sort_slice(left, right);
}

static void merge_sort_combine(int left, int mid, int right) {
  int i = left;
  int j = mid + 1;
  int write_index = left;

  while (i <= mid && j <= right) {
    if (merge_sort_values[i] <= merge_sort_values[j]) {
      merge_sort_buffer[write_index++] = merge_sort_values[i++];
    } else {
      merge_sort_buffer[write_index++] = merge_sort_values[j++];
    }
  }

  while (i <= mid) {
    merge_sort_buffer[write_index++] = merge_sort_values[i++];
  }

  while (j <= right) {
    merge_sort_buffer[write_index++] = merge_sort_values[j++];
  }

  for (int index = left; index <= right; index++) {
    merge_sort_values[index] = merge_sort_buffer[index];
  }
}

static const char* merge_sort_slice(int left, int right) {
  char* buffer = merge_sort_buffers[merge_sort_buffer_cursor++ % 32];
  buffer[0] = '\\0';

  for (int index = left; index <= right; index++) {
    char fragment[16];
    snprintf(
      fragment,
      sizeof(fragment),
      "%s%d",
      index == left ? "" : ",",
      merge_sort_values[index]
    );
    strncat(buffer, fragment, 127 - strlen(buffer));
  }

  return buffer;
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `static const int dfs_graph[6][3] = {
  {1, 2, -1},
  {3, 4, -1},
  {5, -1, -1},
  {-1, -1, -1},
  {-1, -1, -1},
  {-1, -1, -1},
};
static char dfs_buffers[32][128];
static int dfs_buffer_cursor = 0;

const char* dfs(int node, int visitedMask) {
  char* result = dfs_buffers[dfs_buffer_cursor++ % 32];
  char fragment[16];
  result[0] = '\\0';
  snprintf(fragment, sizeof(fragment), "%d", node);
  strncat(result, fragment, 127 - strlen(result));

  for (int index = 0; index < 3; index++) {
    int neighbor = dfs_graph[node][index];
    if (neighbor < 0) {
      break;
    }
    if ((visitedMask & (1 << neighbor)) == 0) {
      const char* tail = dfs(neighbor, visitedMask | (1 << neighbor));
      strncat(result, ",", 127 - strlen(result));
      strncat(result, tail, 127 - strlen(result));
    }
  }

  return result;
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `static const int tsp_cities = 4;
static const int tsp_adj_mat[4][4] = {
  {0, 20, 42, 35},
  {20, 0, 30, 34},
  {42, 30, 0, 12},
  {35, 34, 12, 0},
};

int tsp(int u, int mask) {
  if (mask == (1 << tsp_cities) - 1) {
    return tsp_adj_mat[u][0];
  }

  int best = 1000000000;
  for (int v = 0; v < tsp_cities; v++) {
    if ((mask & (1 << v)) == 0) {
      int candidate = tsp_adj_mat[u][v] + tsp(v, mask | (1 << v));
      if (candidate < best) {
        best = candidate;
      }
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
    code: `static const int binary_search_values[] = {1, 4, 7, 9, 12, 15, 19};

int binarySearch(int left, int right, int target) {
  if (left > right) {
    return -1;
  }

  int mid = left + (right - left) / 2;
  if (binary_search_values[mid] == target) {
    return mid;
  }
  if (binary_search_values[mid] > target) {
    return binarySearch(left, mid - 1, target);
  }

  return binarySearch(mid + 1, right, target);
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
