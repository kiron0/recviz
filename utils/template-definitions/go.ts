import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const GO_CUSTOM_BOILERPLATE = `func myRecursion(n int) int {
	if n <= 0 {
		return 0
	}

	return myRecursion(n-1) + n
}`

export const GO_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `func fibonacci(n int) int {
	if n == 0 || n == 1 {
		return n
	}

	return fibonacci(n-1) + fibonacci(n-2)
}`,
  },
  factorial: {
    code: `func factorial(n int) int {
	if n <= 1 {
		return 1
	}

	return n * factorial(n-1)
}`,
  },
  binomialCoefficient: {
    code: `func binomial(n int, k int) int {
	if k == 0 || k == n {
		return 1
	}

	return binomial(n-1, k-1) + binomial(n-1, k)
}`,
  },
  subsetSum: {
    code: `var subsetSumValues = []int{1, 3, 4, 5, 2, 10}

func subsetSum(i int, s int) int {
	if s == 0 {
		return 1
	}
	if i == len(subsetSumValues) || s < 0 {
		return 0
	}

	return subsetSum(i+1, s) + subsetSum(i+1, s-subsetSumValues[i])
}`,
  },
  zeroOneKnapsack: {
    code: `var knapsackValues = []int{100, 70, 50, 10}
var knapsackWeights = []int{10, 4, 6, 12}

func knapsack(i int, s int) int {
	if s < 0 {
		return -1000000000
	}
	if i == len(knapsackValues) {
		return 0
	}

	skip := knapsack(i+1, s)
	take := knapsackValues[i] + knapsack(i+1, s-knapsackWeights[i])
	if skip > take {
		return skip
	}
	return take
}`,
  },
  coinChange: {
    code: `var coinChangeValues = []int{1, 3, 4, 5}

func coinChange(v int) int {
	if v == 0 {
		return 0
	}
	if v < 0 {
		return 1000000000
	}

	best := 1000000000
	for _, coin := range coinChangeValues {
		candidate := 1 + coinChange(v-coin)
		if candidate < best {
			best = candidate
		}
	}

	return best
}`,
  },
  longestCommonSubsequence: {
    code: `const lcsA = "AGTB"
const lcsB = "GTXAB"

func lcs(i int, j int) int {
	if i == len(lcsA) || j == len(lcsB) {
		return 0
	}
	if lcsA[i] == lcsB[j] {
		return 1 + lcs(i+1, j+1)
	}

	skipA := lcs(i+1, j)
	skipB := lcs(i, j+1)
	if skipA > skipB {
		return skipA
	}
	return skipB
}`,
  },
  editDistance: {
    code: `const editDistanceSource = "kitten"
const editDistanceTarget = "sitting"

func editDistance(i int, j int) int {
	if i == len(editDistanceSource) {
		return len(editDistanceTarget) - j
	}
	if j == len(editDistanceTarget) {
		return len(editDistanceSource) - i
	}
	if editDistanceSource[i] == editDistanceTarget[j] {
		return editDistance(i+1, j+1)
	}

	removeCost := editDistance(i+1, j)
	insertCost := editDistance(i, j+1)
	replaceCost := editDistance(i+1, j+1)
	best := removeCost
	if insertCost < best {
		best = insertCost
	}
	if replaceCost < best {
		best = replaceCost
	}
	return 1 + best
}`,
  },
  mergeSort: {
    code: `var mergeSortValues = []int{9, 4, 7, 3, 1, 8, 2, 6, 5}
var mergeSortBuffer = make([]int, len(mergeSortValues))

func mergeSort(left int, right int) string {
	if left >= right {
		return mergeSortSlice(left, right)
	}

	mid := left + (right-left)/2
	mergeSort(left, mid)
	mergeSort(mid+1, right)
	mergeSortCombine(left, mid, right)
	return mergeSortSlice(left, right)
}

func mergeSortCombine(left int, mid int, right int) {
	i := left
	j := mid + 1
	writeIndex := left

	for i <= mid && j <= right {
		if mergeSortValues[i] <= mergeSortValues[j] {
			mergeSortBuffer[writeIndex] = mergeSortValues[i]
			i++
		} else {
			mergeSortBuffer[writeIndex] = mergeSortValues[j]
			j++
		}
		writeIndex++
	}

	for i <= mid {
		mergeSortBuffer[writeIndex] = mergeSortValues[i]
		i++
		writeIndex++
	}

	for j <= right {
		mergeSortBuffer[writeIndex] = mergeSortValues[j]
		j++
		writeIndex++
	}

	for index := left; index <= right; index++ {
		mergeSortValues[index] = mergeSortBuffer[index]
	}
}

func mergeSortSlice(left int, right int) string {
	parts := make([]string, 0, right-left+1)
	for index := left; index <= right; index++ {
		parts = append(parts, strconv.Itoa(mergeSortValues[index]))
	}
	return strings.Join(parts, ",")
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `var dfsGraph = [][]int{
	{1, 2},
	{3, 4},
	{5},
	{},
	{},
	{},
}

func dfs(node int, visitedMask int) string {
	var builder strings.Builder
	builder.WriteString(strconv.Itoa(node))

	for _, neighbor := range dfsGraph[node] {
		if (visitedMask & (1 << neighbor)) == 0 {
			builder.WriteString(",")
			builder.WriteString(dfs(neighbor, visitedMask|(1<<neighbor)))
		}
	}

	return builder.String()
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `var tspAdjMat = [][]int{
	{0, 20, 42, 35},
	{20, 0, 30, 34},
	{42, 30, 0, 12},
	{35, 34, 12, 0},
}

func tsp(u int, mask int) int {
	if mask == (1<<len(tspAdjMat))-1 {
		return tspAdjMat[u][0]
	}

	best := 1000000000
	for v := 0; v < len(tspAdjMat); v++ {
		if (mask & (1 << v)) == 0 {
			candidate := tspAdjMat[u][v] + tsp(v, mask|(1<<v))
			if candidate < best {
				best = candidate
			}
		}
	}

	return best
}`,
  },
  fastPower: {
    code: `func fastPower(a int, n int) int {
	if n == 0 {
		return 1
	}
	if n%2 == 0 {
		return fastPower(a*a, n/2)
	}

	return a * fastPower(a*a, (n-1)/2)
}`,
  },
  binarySearch: {
    code: `var binarySearchValues = []int{1, 4, 7, 9, 12, 15, 19}

func binarySearch(left int, right int, target int) int {
	if left > right {
		return -1
	}

	mid := left + (right-left)/2
	if binarySearchValues[mid] == target {
		return mid
	}
	if binarySearchValues[mid] > target {
		return binarySearch(left, mid-1, target)
	}

	return binarySearch(mid+1, right, target)
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
