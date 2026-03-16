import type { BuiltInTemplateName, TemplateOverride } from "./shared"

export const RUST_CUSTOM_BOILERPLATE = `fn my_recursion(n: i32) -> i32 {
    if n <= 0 {
        return 0;
    }

    my_recursion(n - 1) + n
}`

export const RUST_TEMPLATE_OVERRIDES = {
  fibonacci: {
    code: `fn fibonacci(n: i32) -> i32 {
    if n == 0 || n == 1 {
        return n;
    }

    fibonacci(n - 1) + fibonacci(n - 2)
}`,
  },
  factorial: {
    code: `fn factorial(n: i32) -> i32 {
    if n <= 1 {
        return 1;
    }

    n * factorial(n - 1)
}`,
  },
  binomialCoefficient: {
    code: `fn binomial(n: i32, k: i32) -> i32 {
    if k == 0 || k == n {
        return 1;
    }

    binomial(n - 1, k - 1) + binomial(n - 1, k)
}`,
  },
  subsetSum: {
    code: `const SUBSET_SUM_VALUES: [i32; 6] = [1, 3, 4, 5, 2, 10];

fn subset_sum(i: i32, s: i32) -> i32 {
    if s == 0 {
        return 1;
    }
    if i as usize == SUBSET_SUM_VALUES.len() || s < 0 {
        return 0;
    }

    subset_sum(i + 1, s) + subset_sum(i + 1, s - SUBSET_SUM_VALUES[i as usize])
}`,
  },
  zeroOneKnapsack: {
    code: `const KNAPSACK_VALUES: [i32; 4] = [100, 70, 50, 10];
const KNAPSACK_WEIGHTS: [i32; 4] = [10, 4, 6, 12];

fn knapsack(i: i32, s: i32) -> i32 {
    if s < 0 {
        return -1_000_000_000;
    }
    if i as usize == KNAPSACK_VALUES.len() {
        return 0;
    }

    let skip = knapsack(i + 1, s);
    let take = KNAPSACK_VALUES[i as usize] + knapsack(i + 1, s - KNAPSACK_WEIGHTS[i as usize]);
    skip.max(take)
}`,
  },
  coinChange: {
    code: `const COIN_CHANGE_VALUES: [i32; 4] = [1, 3, 4, 5];

fn coin_change(v: i32) -> i32 {
    if v == 0 {
        return 0;
    }
    if v < 0 {
        return 1_000_000_000;
    }

    let mut best = 1_000_000_000;
    for coin in COIN_CHANGE_VALUES {
        let candidate = 1 + coin_change(v - coin);
        if candidate < best {
            best = candidate;
        }
    }

    best
}`,
  },
  longestCommonSubsequence: {
    code: `const LCS_A: &[u8] = b"AGTB";
const LCS_B: &[u8] = b"GTXAB";

fn lcs(i: i32, j: i32) -> i32 {
    if i as usize == LCS_A.len() || j as usize == LCS_B.len() {
        return 0;
    }
    if LCS_A[i as usize] == LCS_B[j as usize] {
        return 1 + lcs(i + 1, j + 1);
    }

    lcs(i + 1, j).max(lcs(i, j + 1))
}`,
  },
  editDistance: {
    code: `const EDIT_DISTANCE_SOURCE: &[u8] = b"kitten";
const EDIT_DISTANCE_TARGET: &[u8] = b"sitting";

fn edit_distance(i: i32, j: i32) -> i32 {
    if i as usize == EDIT_DISTANCE_SOURCE.len() {
        return EDIT_DISTANCE_TARGET.len() as i32 - j;
    }
    if j as usize == EDIT_DISTANCE_TARGET.len() {
        return EDIT_DISTANCE_SOURCE.len() as i32 - i;
    }
    if EDIT_DISTANCE_SOURCE[i as usize] == EDIT_DISTANCE_TARGET[j as usize] {
        return edit_distance(i + 1, j + 1);
    }

    1 + edit_distance(i + 1, j)
        .min(edit_distance(i, j + 1))
        .min(edit_distance(i + 1, j + 1))
}`,
  },
  mergeSort: {
    code: `std::thread_local! {
    static MERGE_SORT_VALUES: std::cell::RefCell<Vec<i32>> =
        std::cell::RefCell::new(vec![9, 4, 7, 3, 1, 8, 2, 6, 5]);
}

fn merge_sort(left: i32, right: i32) -> String {
    if left >= right {
        return merge_sort_slice(left, right);
    }

    let mid = left + (right - left) / 2;
    merge_sort(left, mid);
    merge_sort(mid + 1, right);
    merge_sort_combine(left, mid, right);
    merge_sort_slice(left, right)
}

fn merge_sort_combine(left: i32, mid: i32, right: i32) {
    MERGE_SORT_VALUES.with(|values_cell| {
        let mut values = values_cell.borrow_mut();
        let mut buffer = values.clone();
        let mut i = left as usize;
        let mut j = (mid + 1) as usize;
        let mut write_index = left as usize;
        let mid_usize = mid as usize;
        let right_usize = right as usize;

        while i <= mid_usize && j <= right_usize {
            if values[i] <= values[j] {
                buffer[write_index] = values[i];
                i += 1;
            } else {
                buffer[write_index] = values[j];
                j += 1;
            }
            write_index += 1;
        }

        while i <= mid_usize {
            buffer[write_index] = values[i];
            i += 1;
            write_index += 1;
        }

        while j <= right_usize {
            buffer[write_index] = values[j];
            j += 1;
            write_index += 1;
        }

        for index in left as usize..=right as usize {
            values[index] = buffer[index];
        }
    });
}

fn merge_sort_slice(left: i32, right: i32) -> String {
    MERGE_SORT_VALUES.with(|values_cell| {
        values_cell.borrow()[left as usize..=right as usize]
            .iter()
            .map(|value| value.to_string())
            .collect::<Vec<_>>()
            .join(",")
    })
}`,
    parameters: [
      { name: "left", type: "number", defaultValue: 0 },
      { name: "right", type: "number", defaultValue: 8 },
    ],
  },
  depthFirstTraversal: {
    code: `const DFS_GRAPH: [&[i32]; 6] = [&[1, 2], &[3, 4], &[5], &[], &[], &[]];

fn dfs(node: i32, visited_mask: i32) -> String {
    let mut order = node.to_string();

    for neighbor in DFS_GRAPH[node as usize] {
        if (visited_mask & (1 << neighbor)) == 0 {
            order.push(',');
            order.push_str(&dfs(*neighbor, visited_mask | (1 << neighbor)));
        }
    }

    order
}`,
    parameters: [
      { name: "node", type: "number", defaultValue: 0 },
      { name: "visitedMask", type: "number", defaultValue: 1 },
    ],
  },
  travelingSalesman: {
    code: `const TSP_ADJ_MAT: [[i32; 4]; 4] = [
    [0, 20, 42, 35],
    [20, 0, 30, 34],
    [42, 30, 0, 12],
    [35, 34, 12, 0],
];

fn tsp(u: i32, mask: i32) -> i32 {
    if mask == (1 << TSP_ADJ_MAT.len()) - 1 {
        return TSP_ADJ_MAT[u as usize][0];
    }

    let mut best = 1_000_000_000;
    for v in 0..TSP_ADJ_MAT.len() as i32 {
        if (mask & (1 << v)) == 0 {
            let candidate = TSP_ADJ_MAT[u as usize][v as usize] + tsp(v, mask | (1 << v));
            if candidate < best {
                best = candidate;
            }
        }
    }

    best
}`,
  },
  fastPower: {
    code: `fn fast_power(a: i32, n: i32) -> i32 {
    if n == 0 {
        return 1;
    }
    if n % 2 == 0 {
        return fast_power(a * a, n / 2);
    }

    a * fast_power(a * a, (n - 1) / 2)
}`,
  },
  binarySearch: {
    code: `const BINARY_SEARCH_VALUES: [i32; 7] = [1, 4, 7, 9, 12, 15, 19];

fn binary_search(left: i32, right: i32, target: i32) -> i32 {
    if left > right {
        return -1;
    }

    let mid = left + (right - left) / 2;
    if BINARY_SEARCH_VALUES[mid as usize] == target {
        return mid;
    }
    if BINARY_SEARCH_VALUES[mid as usize] > target {
        return binary_search(left, mid - 1, target);
    }

    binary_search(mid + 1, right, target)
}`,
  },
} satisfies Record<BuiltInTemplateName, TemplateOverride>
