export type RecursionTemplateValueType = 'number' | 'string' | 'array';

export interface RecursionTemplateValue {
  name: string;
  type: RecursionTemplateValueType;
  defaultValue: string | number;
}

export interface RecursionTemplate {
  name: string;
  description: string;
  code: string;
  globalVariables?: RecursionTemplateValue[];
  parameters: RecursionTemplateValue[];
  memoizable: boolean;
}

export const RECURSION_TEMPLATES: Record<string, RecursionTemplate> = {
  fibonacci: {
    name: 'Fibonacci',
    description: 'Compute the nth Fibonacci number',
    code: `function fibonacci(n) {
  if (n == 0 || n == 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 5 }
    ],
    memoizable: true
  },

  factorial: {
    name: 'Factorial',
    description: 'Calculate the factorial of n',
    code: `function factorial(n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 5 }
    ],
    memoizable: false
  },

  binomialCoefficient: {
    name: 'Binomial Coefficient',
    description: 'Count subsets of size k chosen from n items',
    code: `function binomial(n, k) {
  // given n items, how many different possible subsets of k items can be formed

  if (k === 0 || k === n) return 1;
  return binomial(n - 1, k - 1) + binomial(n - 1, k);
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 5 },
      { name: 'k', type: 'number', defaultValue: 2 }
    ],
    memoizable: true
  },

  subsetSum: {
    name: 'Subset Sum',
    description: 'Count subsets whose sum reaches the target',
    code: `function subsetSum(i,s) {
  // i-th number of arr, missing s for the current subset to arrive at the target sum

  if (s == 0) return 1
  if (i == arr.length || s < 0) return 0

  return subsetSum(i+1, s) + subsetSum(i+1, s-arr[i])
}`,
    globalVariables: [
      { name: 'arr', type: 'array', defaultValue: '[1,3,4,5,2,10]' }
    ],
    parameters: [
      { name: 'i', type: 'number', defaultValue: 0 },
      { name: 's', type: 'number', defaultValue: 7 }
    ],
    memoizable: true
  },

  zeroOneKnapsack: {
    name: '0-1 Knapsack',
    description: 'Pick items to maximize value within capacity',
    code: `function knapsack(i,s) {
  // i-th item, knapsack with available capacity s

  if (s < 0) return -Infinity
  if (i == v.length) return 0

  return Math.max(
    knapsack(i+1, s),
    v[i] + knapsack(i+1, s-w[i])
  )
}`,
    globalVariables: [
      { name: 'v', type: 'array', defaultValue: '[100,70,50,10]' },
      { name: 'w', type: 'array', defaultValue: '[10,4,6,12]' }
    ],
    parameters: [
      { name: 'i', type: 'number', defaultValue: 0 },
      { name: 's', type: 'number', defaultValue: 12 }
    ],
    memoizable: true
  },

  coinChange: {
    name: 'Coin Change',
    description: 'Minimum number of coins needed for a target value',
    code: `function coinChange(v) {
  // remaining v cents

  if (v == 0) return 0
  if (v < 0) return Infinity

  let ans = Infinity
  for (const coin of coins)
    ans = Math.min(
      ans,
      1 + coinChange(v - coin)
    )
  return ans
}`,
    globalVariables: [
      { name: 'coins', type: 'array', defaultValue: '[1,3,4,5]' }
    ],
    parameters: [
      { name: 'v', type: 'number', defaultValue: 5 }
    ],
    memoizable: true
  },

  longestCommonSubsequence: {
    name: 'Longest Common Subsequence',
    description: 'Find the LCS length using two string indices',
    code: `function lcs(i,j) {
  // i-th char of a, j-th char of b

  if (i == a.length || j == b.length) return 0

  if (a[i] == b[j])
    return 1 + lcs(i+1, j+1)

  return Math.max(
    lcs(i+1, j),
    lcs(i, j+1)
  )
}`,
    globalVariables: [
      { name: 'a', type: 'string', defaultValue: "'AGTB'" },
      { name: 'b', type: 'string', defaultValue: "'GTXAB'" }
    ],
    parameters: [
      { name: 'i', type: 'number', defaultValue: 0 },
      { name: 'j', type: 'number', defaultValue: 0 }
    ],
    memoizable: true
  },

  travelingSalesman: {
    name: 'Traveling Salesman Problem',
    description: 'Compute the minimum Hamiltonian cycle cost with bitmask recursion',
    code: `function tsp(u,mask) {
  // current city u, set of visited cities mask (including u)

  // all cities were visited
  if (mask == (1 << cities) - 1)
    return adjMat[u][0]

  let ans = Infinity

  // for each unvisited city v
  for (let v = 0; v < cities; v++)
    if ((mask & (1 << v)) == 0)
      ans = Math.min(
        ans,
        adjMat[u][v] + tsp(v, mask | (1 << v))
      )

  return ans
}`,
    globalVariables: [
      { name: 'cities', type: 'number', defaultValue: 4 },
      {
        name: 'adjMat',
        type: 'array',
        defaultValue: '[[0,20,42,35],[20,0,30,34],[42,30,0,12],[35,34,12,0]]'
      }
    ],
    parameters: [
      { name: 'u', type: 'number', defaultValue: 0 },
      { name: 'mask', type: 'number', defaultValue: 1 }
    ],
    memoizable: true
  },

  fastPower: {
    name: 'Fast Power',
    description: 'Exponentiation by squaring',
    code: `function fastPower(a,n) {
  if (n == 0)
    return 1

  if (n % 2 == 0)
    return fastPower(a*a, n/2)

  return a * fastPower(a*a, (n-1)/2)
}`,
    parameters: [
      { name: 'a', type: 'number', defaultValue: 2 },
      { name: 'n', type: 'number', defaultValue: 5 }
    ],
    memoizable: false
  },

  factorial: {
    name: 'Factorial',
    description: 'Calculate the factorial of n',
    code: `function factorial(n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 5 }
    ],
    memoizable: false
  },

  stringPermutations: {
    name: 'String Permutations',
    description: 'Generate all permutations of a string',
    code: `function permute(str, prefix = '') {
  if (str.length === 0) {
    console.log(prefix);
    return;
  }

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const remaining = str.slice(0, i) + str.slice(i + 1);
    permute(remaining, prefix + char);
  }
}`,
    parameters: [
      { name: 'str', type: 'string', defaultValue: 'ABC' }
    ],
    memoizable: false
  },

  sumArray: {
    name: 'Sum Array',
    description: 'Recursively sum all elements in an array',
    code: `function sumArray(arr) {
  if (arr.length === 0) return 0;
  return arr[0] + sumArray(arr.slice(1));
}`,
    parameters: [
      { name: 'arr', type: 'array', defaultValue: '[1,2,3,4,5]' }
    ],
    memoizable: false
  },

  binarySearch: {
    name: 'Binary Search',
    description: 'Search for an element in sorted array',
    code: `function binarySearch(arr, target, left = 0, right = arr.length - 1) {
  if (left > right) return -1;

  const mid = Math.floor((left + right) / 2);
  if (arr[mid] === target) return mid;
  if (arr[mid] > target) return binarySearch(arr, target, left, mid - 1);
  return binarySearch(arr, target, mid + 1, right);
}`,
    parameters: [
      { name: 'arr', type: 'array', defaultValue: '[1,3,5,7,9,11]' },
      { name: 'target', type: 'number', defaultValue: 7 }
    ],
    memoizable: false
  },

  nQueens: {
    name: 'N-Queens (Count Solutions)',
    description: 'Count valid N-Queens placements',
    code: `function countNQueens(n) {
  let count = 0;
  const board = Array(n).fill(-1);

  function isSafe(row, col) {
    for (let i = 0; i < row; i++) {
      if (board[i] === col || Math.abs(board[i] - col) === Math.abs(i - row)) {
        return false;
      }
    }
    return true;
  }

  function solve(row) {
    if (row === n) {
      count++;
      return;
    }
    for (let col = 0; col < n; col++) {
      if (isSafe(row, col)) {
        board[row] = col;
        solve(row + 1);
        board[row] = -1;
      }
    }
  }

  solve(0);
  return count;
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 4 }
    ],
    memoizable: false
  }
};

export const TEMPLATE_NAMES = Object.keys(RECURSION_TEMPLATES) as Array<keyof typeof RECURSION_TEMPLATES>;
