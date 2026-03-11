export interface RecursionTemplate {
  name: string;
  description: string;
  code: string;
  parameters: {
    name: string;
    type: 'number' | 'string' | 'array';
    defaultValue: string | number;
  }[];
  memoizable: boolean;
}

export const RECURSION_TEMPLATES: Record<string, RecursionTemplate> = {
  fibonacci: {
    name: 'Fibonacci',
    description: 'Calculate the nth Fibonacci number',
    code: `function fibonacci(n) {
  if (n <= 1) return n;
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
    description: 'Calculate C(n, k) - combinations',
    code: `function binomial(n, k) {
  if (k === 0 || k === n) return 1;
  return binomial(n - 1, k - 1) + binomial(n - 1, k);
}`,
    parameters: [
      { name: 'n', type: 'number', defaultValue: 5 },
      { name: 'k', type: 'number', defaultValue: 2 }
    ],
    memoizable: true
  },

  coinChange: {
    name: 'Coin Change',
    description: 'Minimum coins needed for amount (dynamic programming)',
    code: `function coinChange(coins, amount) {
  if (amount === 0) return 0;
  if (amount < 0) return -1;
  
  let minCoins = Infinity;
  for (let coin of coins) {
    const result = coinChange(coins, amount - coin);
    if (result >= 0) {
      minCoins = Math.min(minCoins, result + 1);
    }
  }
  return minCoins === Infinity ? -1 : minCoins;
}`,
    parameters: [
      { name: 'coins', type: 'array', defaultValue: '[1,2,5]' },
      { name: 'amount', type: 'number', defaultValue: 5 }
    ],
    memoizable: true
  },

  powerFunction: {
    name: 'Power (Exponentiation)',
    description: 'Calculate x^n efficiently',
    code: `function power(x, n) {
  if (n === 0) return 1;
  if (n === 1) return x;
  
  const half = power(x, Math.floor(n / 2));
  if (n % 2 === 0) {
    return half * half;
  } else {
    return x * half * half;
  }
}`,
    parameters: [
      { name: 'x', type: 'number', defaultValue: 2 },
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
  },

  longestCommonSubsequence: {
    name: 'Longest Common Subsequence',
    description: 'Find LCS of two strings',
    code: `function lcs(s1, s2) {
  if (s1.length === 0 || s2.length === 0) return 0;
  
  if (s1[0] === s2[0]) {
    return 1 + lcs(s1.slice(1), s2.slice(1));
  }
  
  return Math.max(
    lcs(s1.slice(1), s2),
    lcs(s1, s2.slice(1))
  );
}`,
    parameters: [
      { name: 's1', type: 'string', defaultValue: 'ABCD' },
      { name: 's2', type: 'string', defaultValue: 'ACBD' }
    ],
    memoizable: true
  },

  subsetSum: {
    name: 'Subset Sum',
    description: 'Check if subset with given sum exists',
    code: `function subsetSum(arr, target) {
  if (target === 0) return true;
  if (arr.length === 0) return false;
  
  const [first, ...rest] = arr;
  
  return subsetSum(rest, target - first) || subsetSum(rest, target);
}`,
    parameters: [
      { name: 'arr', type: 'array', defaultValue: '[3,34,4,12,5,2]' },
      { name: 'target', type: 'number', defaultValue: 9 }
    ],
    memoizable: true
  }
};

export const TEMPLATE_NAMES = Object.keys(RECURSION_TEMPLATES) as Array<keyof typeof RECURSION_TEMPLATES>;
