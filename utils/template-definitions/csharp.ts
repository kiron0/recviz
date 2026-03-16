import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const CSHARP_CUSTOM_BOILERPLATE = `public static class RecursionProgram {
  public static int MyRecursion(int n) {
    if (n <= 0) {
      return 0;
    }

    return MyRecursion(n - 1) + n;
  }
}`

export const CSHARP_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `public static class RecursionProgram {
  public static int Fibonacci(int n) {
    if (n == 0 || n == 1) {
      return n;
    }

    return Fibonacci(n - 1) + Fibonacci(n - 2);
  }
}`,
  },
  factorial: {
    code: `public static class RecursionProgram {
  public static int Factorial(int n) {
    if (n <= 1) {
      return 1;
    }

    return n * Factorial(n - 1);
  }
}`,
  },
  binomialCoefficient: {
    code: `public static class RecursionProgram {
  public static int Binomial(int n, int k) {
    if (k == 0 || k == n) {
      return 1;
    }

    return Binomial(n - 1, k - 1) + Binomial(n - 1, k);
  }
}`,
  },
  subsetSum: {
    code: `public static class RecursionProgram {
  private static readonly int[] SubsetSumValues = {1, 3, 4, 5, 2, 10};

  public static int SubsetSum(int i, int s) {
    if (s == 0) {
      return 1;
    }
    if (i == SubsetSumValues.Length || s < 0) {
      return 0;
    }

    return SubsetSum(i + 1, s) + SubsetSum(i + 1, s - SubsetSumValues[i]);
  }
}`,
  },
  zeroOneKnapsack: {
    code: `public static class RecursionProgram {
  private static readonly int[] KnapsackValues = {100, 70, 50, 10};
  private static readonly int[] KnapsackWeights = {10, 4, 6, 12};

  public static int Knapsack(int i, int s) {
    if (s < 0) {
      return -1_000_000_000;
    }
    if (i == KnapsackValues.Length) {
      return 0;
    }

    int skip = Knapsack(i + 1, s);
    int take = KnapsackValues[i] + Knapsack(i + 1, s - KnapsackWeights[i]);
    return Math.Max(skip, take);
  }
}`,
  },
  coinChange: {
    code: `public static class RecursionProgram {
  private static readonly int[] Coins = {1, 3, 4, 5};

  public static int CoinChange(int v) {
    if (v == 0) {
      return 0;
    }
    if (v < 0) {
      return 1_000_000_000;
    }

    int best = 1_000_000_000;
    foreach (int coin in Coins) {
      best = Math.Min(best, 1 + CoinChange(v - coin));
    }

    return best;
  }
}`,
  },
  longestCommonSubsequence: {
    code: `public static class RecursionProgram {
  private const string LcsA = "AGTB";
  private const string LcsB = "GTXAB";

  public static int Lcs(int i, int j) {
    if (i == LcsA.Length || j == LcsB.Length) {
      return 0;
    }
    if (LcsA[i] == LcsB[j]) {
      return 1 + Lcs(i + 1, j + 1);
    }

    return Math.Max(Lcs(i + 1, j), Lcs(i, j + 1));
  }
}`,
  },
  editDistance: {
    code: `public static class RecursionProgram {
  private const string EditDistanceSource = "kitten";
  private const string EditDistanceTarget = "sitting";

  public static int EditDistance(int i, int j) {
    if (i == EditDistanceSource.Length) {
      return EditDistanceTarget.Length - j;
    }
    if (j == EditDistanceTarget.Length) {
      return EditDistanceSource.Length - i;
    }
    if (EditDistanceSource[i] == EditDistanceTarget[j]) {
      return EditDistance(i + 1, j + 1);
    }

    return 1 + Math.Min(
      EditDistance(i + 1, j),
      Math.Min(EditDistance(i, j + 1), EditDistance(i + 1, j + 1))
    );
  }
}`,
  },
  mergeSort: {
    code: `public static class RecursionProgram {
  private static readonly int[] MergeSortValues = {9, 4, 7, 3, 1, 8, 2, 6, 5};
  private static readonly int[] MergeSortBuffer = new int[MergeSortValues.Length];

  public static string MergeSort(int left, int right) {
    if (left >= right) {
      return MergeSortSlice(left, right);
    }

    int mid = left + (right - left) / 2;
    MergeSort(left, mid);
    MergeSort(mid + 1, right);
    MergeSortCombine(left, mid, right);
    return MergeSortSlice(left, right);
  }

  private static void MergeSortCombine(int left, int mid, int right) {
    int i = left;
    int j = mid + 1;
    int writeIndex = left;

    while (i <= mid && j <= right) {
      if (MergeSortValues[i] <= MergeSortValues[j]) {
        MergeSortBuffer[writeIndex++] = MergeSortValues[i++];
      } else {
        MergeSortBuffer[writeIndex++] = MergeSortValues[j++];
      }
    }

    while (i <= mid) {
      MergeSortBuffer[writeIndex++] = MergeSortValues[i++];
    }

    while (j <= right) {
      MergeSortBuffer[writeIndex++] = MergeSortValues[j++];
    }

    for (int index = left; index <= right; index++) {
      MergeSortValues[index] = MergeSortBuffer[index];
    }
  }

  private static string MergeSortSlice(int left, int right) {
    return string.Join(",", MergeSortValues[left..(right + 1)]);
  }
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `public static class RecursionProgram {
  private static readonly int[][] DfsGraph = {
    new[] {1, 2},
    new[] {3, 4},
    new[] {5},
    System.Array.Empty<int>(),
    System.Array.Empty<int>(),
    System.Array.Empty<int>(),
  };

  public static string Dfs(int node, int visitedMask) {
    var builder = new System.Text.StringBuilder();
    builder.Append(node);

    foreach (int neighbor in DfsGraph[node]) {
      if ((visitedMask & (1 << neighbor)) == 0) {
        builder.Append(",").Append(Dfs(neighbor, visitedMask | (1 << neighbor)));
      }
    }

    return builder.ToString();
  }
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `public static class RecursionProgram {
  private static readonly int[][] TspAdjMat = {
    new[] {0, 20, 42, 35},
    new[] {20, 0, 30, 34},
    new[] {42, 30, 0, 12},
    new[] {35, 34, 12, 0},
  };

  public static int Tsp(int u, int mask) {
    if (mask == (1 << TspAdjMat.Length) - 1) {
      return TspAdjMat[u][0];
    }

    int best = 1_000_000_000;
    for (int v = 0; v < TspAdjMat.Length; v++) {
      if ((mask & (1 << v)) == 0) {
        best = Math.Min(best, TspAdjMat[u][v] + Tsp(v, mask | (1 << v)));
      }
    }

    return best;
  }
}`,
  },
  fastPower: {
    code: `public static class RecursionProgram {
  public static int FastPower(int a, int n) {
    if (n == 0) {
      return 1;
    }
    if (n % 2 == 0) {
      return FastPower(a * a, n / 2);
    }

    return a * FastPower(a * a, (n - 1) / 2);
  }
}`,
  },
  binarySearch: {
    code: `public static class RecursionProgram {
  private static readonly int[] BinarySearchValues = {1, 4, 7, 9, 12, 15, 19};

  public static int BinarySearch(int left, int right, int target) {
    if (left > right) {
      return -1;
    }

    int mid = left + (right - left) / 2;
    if (BinarySearchValues[mid] == target) {
      return mid;
    }
    if (BinarySearchValues[mid] > target) {
      return BinarySearch(left, mid - 1, target);
    }

    return BinarySearch(mid + 1, right, target);
  }
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
