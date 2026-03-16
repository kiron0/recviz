import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const JAVA_CUSTOM_BOILERPLATE = `public final class RecursionProgram {
  public static int myRecursion(int n) {
    if (n <= 0) {
      return 0;
    }

    return myRecursion(n - 1) + n;
  }
}`

export const JAVA_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `public final class RecursionProgram {
  public static int fibonacci(int n) {
    if (n == 0 || n == 1) {
      return n;
    }

    return fibonacci(n - 1) + fibonacci(n - 2);
  }
}`,
  },
  factorial: {
    code: `public final class RecursionProgram {
  public static int factorial(int n) {
    if (n <= 1) {
      return 1;
    }

    return n * factorial(n - 1);
  }
}`,
  },
  binomialCoefficient: {
    code: `public final class RecursionProgram {
  public static int binomial(int n, int k) {
    if (k == 0 || k == n) {
      return 1;
    }

    return binomial(n - 1, k - 1) + binomial(n - 1, k);
  }
}`,
  },
  subsetSum: {
    code: `public final class RecursionProgram {
  private static final int[] SUBSET_SUM_VALUES = {1, 3, 4, 5, 2, 10};

  public static int subsetSum(int i, int s) {
    if (s == 0) {
      return 1;
    }
    if (i == SUBSET_SUM_VALUES.length || s < 0) {
      return 0;
    }

    return subsetSum(i + 1, s) + subsetSum(i + 1, s - SUBSET_SUM_VALUES[i]);
  }
}`,
  },
  zeroOneKnapsack: {
    code: `public final class RecursionProgram {
  private static final int[] KNAPSACK_VALUES = {100, 70, 50, 10};
  private static final int[] KNAPSACK_WEIGHTS = {10, 4, 6, 12};

  public static int knapsack(int i, int s) {
    if (s < 0) {
      return -1_000_000_000;
    }
    if (i == KNAPSACK_VALUES.length) {
      return 0;
    }

    int skip = knapsack(i + 1, s);
    int take = KNAPSACK_VALUES[i] + knapsack(i + 1, s - KNAPSACK_WEIGHTS[i]);
    return Math.max(skip, take);
  }
}`,
  },
  coinChange: {
    code: `public final class RecursionProgram {
  private static final int[] COINS = {1, 3, 4, 5};

  public static int coinChange(int v) {
    if (v == 0) {
      return 0;
    }
    if (v < 0) {
      return 1_000_000_000;
    }

    int best = 1_000_000_000;
    for (int coin : COINS) {
      best = Math.min(best, 1 + coinChange(v - coin));
    }

    return best;
  }
}`,
  },
  longestCommonSubsequence: {
    code: `public final class RecursionProgram {
  private static final String LCS_A = "AGTB";
  private static final String LCS_B = "GTXAB";

  public static int lcs(int i, int j) {
    if (i == LCS_A.length() || j == LCS_B.length()) {
      return 0;
    }
    if (LCS_A.charAt(i) == LCS_B.charAt(j)) {
      return 1 + lcs(i + 1, j + 1);
    }

    return Math.max(lcs(i + 1, j), lcs(i, j + 1));
  }
}`,
  },
  editDistance: {
    code: `public final class RecursionProgram {
  private static final String EDIT_DISTANCE_SOURCE = "kitten";
  private static final String EDIT_DISTANCE_TARGET = "sitting";

  public static int editDistance(int i, int j) {
    if (i == EDIT_DISTANCE_SOURCE.length()) {
      return EDIT_DISTANCE_TARGET.length() - j;
    }
    if (j == EDIT_DISTANCE_TARGET.length()) {
      return EDIT_DISTANCE_SOURCE.length() - i;
    }
    if (EDIT_DISTANCE_SOURCE.charAt(i) == EDIT_DISTANCE_TARGET.charAt(j)) {
      return editDistance(i + 1, j + 1);
    }

    return 1 + Math.min(
      editDistance(i + 1, j),
      Math.min(editDistance(i, j + 1), editDistance(i + 1, j + 1))
    );
  }
}`,
  },
  mergeSort: {
    code: `public final class RecursionProgram {
  private static final int[] MERGE_SORT_VALUES = {9, 4, 7, 3, 1, 8, 2, 6, 5};
  private static final int[] MERGE_SORT_BUFFER = new int[MERGE_SORT_VALUES.length];

  public static String mergeSort(int left, int right) {
    if (left >= right) {
      return mergeSortSlice(left, right);
    }

    int mid = left + (right - left) / 2;
    mergeSort(left, mid);
    mergeSort(mid + 1, right);
    mergeSortCombine(left, mid, right);
    return mergeSortSlice(left, right);
  }

  private static void mergeSortCombine(int left, int mid, int right) {
    int i = left;
    int j = mid + 1;
    int writeIndex = left;

    while (i <= mid && j <= right) {
      if (MERGE_SORT_VALUES[i] <= MERGE_SORT_VALUES[j]) {
        MERGE_SORT_BUFFER[writeIndex++] = MERGE_SORT_VALUES[i++];
      } else {
        MERGE_SORT_BUFFER[writeIndex++] = MERGE_SORT_VALUES[j++];
      }
    }

    while (i <= mid) {
      MERGE_SORT_BUFFER[writeIndex++] = MERGE_SORT_VALUES[i++];
    }

    while (j <= right) {
      MERGE_SORT_BUFFER[writeIndex++] = MERGE_SORT_VALUES[j++];
    }

    for (int index = left; index <= right; index++) {
      MERGE_SORT_VALUES[index] = MERGE_SORT_BUFFER[index];
    }
  }

  private static String mergeSortSlice(int left, int right) {
    StringBuilder builder = new StringBuilder();
    for (int index = left; index <= right; index++) {
      if (index > left) {
        builder.append(",");
      }
      builder.append(MERGE_SORT_VALUES[index]);
    }
    return builder.toString();
  }
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `public final class RecursionProgram {
  private static final int[][] DFS_GRAPH = {
    {1, 2},
    {3, 4},
    {5},
    {},
    {},
    {},
  };

  public static String dfs(int node, int visitedMask) {
    StringBuilder builder = new StringBuilder();
    builder.append(node);

    for (int neighbor : DFS_GRAPH[node]) {
      if ((visitedMask & (1 << neighbor)) == 0) {
        builder.append(",").append(dfs(neighbor, visitedMask | (1 << neighbor)));
      }
    }

    return builder.toString();
  }
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `public final class RecursionProgram {
  private static final int TSP_CITIES = 4;
  private static final int[][] TSP_ADJ_MAT = {
    {0, 20, 42, 35},
    {20, 0, 30, 34},
    {42, 30, 0, 12},
    {35, 34, 12, 0},
  };

  public static int tsp(int u, int mask) {
    if (mask == (1 << TSP_CITIES) - 1) {
      return TSP_ADJ_MAT[u][0];
    }

    int best = 1_000_000_000;
    for (int v = 0; v < TSP_CITIES; v++) {
      if ((mask & (1 << v)) == 0) {
        best = Math.min(best, TSP_ADJ_MAT[u][v] + tsp(v, mask | (1 << v)));
      }
    }

    return best;
  }
}`,
  },
  fastPower: {
    code: `public final class RecursionProgram {
  public static int fastPower(int a, int n) {
    if (n == 0) {
      return 1;
    }
    if (n % 2 == 0) {
      return fastPower(a * a, n / 2);
    }

    return a * fastPower(a * a, (n - 1) / 2);
  }
}`,
  },
  binarySearch: {
    code: `public final class RecursionProgram {
  private static final int[] BINARY_SEARCH_VALUES = {1, 4, 7, 9, 12, 15, 19};

  public static int binarySearch(int left, int right, int target) {
    if (left > right) {
      return -1;
    }

    int mid = left + (right - left) / 2;
    if (BINARY_SEARCH_VALUES[mid] == target) {
      return mid;
    }
    if (BINARY_SEARCH_VALUES[mid] > target) {
      return binarySearch(left, mid - 1, target);
    }

    return binarySearch(mid + 1, right, target);
  }
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
