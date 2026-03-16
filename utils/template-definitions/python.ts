import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const PYTHON_CUSTOM_BOILERPLATE = `def my_recursion(n):
    if n <= 0:
        return 0

    return my_recursion(n - 1) + n`

export const PYTHON_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `def fibonacci(n):
    if n == 0 or n == 1:
        return n

    return fibonacci(n - 1) + fibonacci(n - 2)`,
  },
  factorial: {
    code: `def factorial(n):
    if n <= 1:
        return 1

    return n * factorial(n - 1)`,
  },
  binomialCoefficient: {
    code: `def binomial(n, k):
    if k == 0 or k == n:
        return 1

    return binomial(n - 1, k - 1) + binomial(n - 1, k)`,
  },
  subsetSum: {
    code: `def subset_sum(i, s):
    if s == 0:
        return 1
    if i == len(arr) or s < 0:
        return 0

    return subset_sum(i + 1, s) + subset_sum(i + 1, s - arr[i])`,
  },
  zeroOneKnapsack: {
    code: `def knapsack(i, s):
    if s < 0:
        return float("-inf")
    if i == len(v):
        return 0

    return max(
        knapsack(i + 1, s),
        v[i] + knapsack(i + 1, s - w[i]),
    )`,
  },
  coinChange: {
    code: `def coin_change(v):
    if v == 0:
        return 0
    if v < 0:
        return float("inf")

    best = float("inf")
    for coin in coins:
        best = min(best, 1 + coin_change(v - coin))

    return best`,
  },
  longestCommonSubsequence: {
    code: `def lcs(i, j):
    if i == len(a) or j == len(b):
        return 0

    if a[i] == b[j]:
        return 1 + lcs(i + 1, j + 1)

    return max(lcs(i + 1, j), lcs(i, j + 1))`,
  },
  editDistance: {
    code: `def edit_distance(i, j):
    if i == len(source):
        return len(target) - j
    if j == len(target):
        return len(source) - i

    if source[i] == target[j]:
        return edit_distance(i + 1, j + 1)

    return 1 + min(
        edit_distance(i + 1, j),
        edit_distance(i, j + 1),
        edit_distance(i + 1, j + 1),
    )`,
  },
  mergeSort: {
    code: `def merge_sort(values):
    if len(values) <= 1:
        return values

    mid = len(values) // 2
    left = merge_sort(values[:mid])
    right = merge_sort(values[mid:])
    merged = []
    i = 0
    j = 0

    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1

    return merged + left[i:] + right[j:]`,
  },
  depthFirstTraversal: {
    code: `def dfs(node):
    order = [node]

    for neighbor in graph[node]:
        if neighbor not in visited:
            visited.append(neighbor)
            order.extend(dfs(neighbor))

    return order`,
  },
  travelingSalesman: {
    code: `def tsp(u, mask):
    if mask == (1 << cities) - 1:
        return adj_mat[u][0]

    best = float("inf")
    for v in range(cities):
        if (mask & (1 << v)) == 0:
            best = min(best, adj_mat[u][v] + tsp(v, mask | (1 << v)))

    return best`,
    globalVariables: [
      { name: "cities", type: "number", defaultValue: 4 },
      {
        name: "adj_mat",
        type: "array",
        defaultValue: "[[0,20,42,35],[20,0,30,34],[42,30,0,12],[35,34,12,0]]",
      },
    ],
  },
  fastPower: {
    code: `def fast_power(a, n):
    if n == 0:
        return 1

    if n % 2 == 0:
        return fast_power(a * a, n // 2)

    return a * fast_power(a * a, (n - 1) // 2)`,
  },
  binarySearch: {
    code: `def binary_search(left, right, target):
    if left > right:
        return -1

    mid = (left + right) // 2

    if values[mid] == target:
        return mid
    if values[mid] > target:
        return binary_search(left, mid - 1, target)

    return binary_search(mid + 1, right, target)`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
