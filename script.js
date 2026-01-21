// ===================== STORAGE =====================
const STORAGE_KEY = "codetype_leaderboard_v4";
const PB_KEY = "codetype_personalbest_v4";
const THEME_KEY = "codetype_theme_v4";
const SOUND_KEY = "codetype_sound_v4";

// ===================== ELEMENTS =====================
const html = document.documentElement;

const toggleThemeBtn = document.getElementById("toggleTheme");
const soundToggle = document.getElementById("soundToggle");
const openHelp = document.getElementById("openHelp");
const helpModal = document.getElementById("helpModal");
const closeHelp = document.getElementById("closeHelp");

const languageSelect = document.getElementById("languageSelect");
const difficultySelect = document.getElementById("difficultySelect");
const timeSelect = document.getElementById("timeSelect");
const strictModeEl = document.getElementById("strictMode");

const startBtn = document.getElementById("startBtn");
const heroStart = document.getElementById("heroStart");
const randomize = document.getElementById("randomize");

const restartBtn = document.getElementById("restartBtn");
const nextSnippetBtn = document.getElementById("nextSnippetBtn");
const focusBtn = document.getElementById("focusBtn");

const codeBox = document.getElementById("codeBox");
const typingArea = document.getElementById("typingArea");

const hero = document.getElementById("hero");

const timeLeftEl = document.getElementById("timeLeft");
const wpmEl = document.getElementById("wpm");
const accEl = document.getElementById("accuracy");
const errEl = document.getElementById("errors");
const streakEl = document.getElementById("streak");

const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const weakChips = document.getElementById("weakChips");
const modeTag = document.getElementById("modeTag");

const leaderboardEl = document.getElementById("leaderboard");
const boardLang = document.getElementById("boardLang");
const boardDiff = document.getElementById("boardDiff");
const clearBoardBtn = document.getElementById("clearBoard");

const bestWpmEl = document.getElementById("bestWpm");
const bestAccEl = document.getElementById("bestAcc");
const bestConsEl = document.getElementById("bestCons");

const resultCard = document.getElementById("resultCard");
const closeResult = document.getElementById("closeResult");
const saveScoreBtn = document.getElementById("saveScoreBtn");
const shareBtn = document.getElementById("shareBtn");

const finalWpm = document.getElementById("finalWpm");
const finalAcc = document.getElementById("finalAcc");
const finalErr = document.getElementById("finalErr");
const finalChars = document.getElementById("finalChars");
const finalLang = document.getElementById("finalLang");
const finalDiff = document.getElementById("finalDiff");
const finalMode = document.getElementById("finalMode");
const finalCons = document.getElementById("finalCons");
const weaknessBox = document.getElementById("weaknessBox");

const shareCard = document.getElementById("shareCard");
const shareLine = document.getElementById("shareLine");
const shareSmall = document.getElementById("shareSmall");

// ===================== UTIL =====================
function langLabel(v) {
  return { js: "JavaScript", python: "Python", java: "Java", cpp: "C++" }[v] || v;
}
function cap(s){ return s[0].toUpperCase() + s.slice(1); }

// ===================== SOUND (tiny click) =====================
let soundEnabled = false;
const audioCtx = (() => {
  try { return new (window.AudioContext || window.webkitAudioContext)(); }
  catch { return null; }
})();

function clickSound(){
  if (!soundEnabled || !audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = "square";
  o.frequency.value = 560;
  g.gain.value = 0.02;
  o.connect(g); g.connect(audioCtx.destination);
  o.start();
  setTimeout(() => { o.stop(); }, 18);
}

// ===================== WEAKNESS GROUPS =====================
const SYMBOL_GROUPS = {
  brackets: new Set(["(", ")", "{", "}", "[", "]", "<", ">"]),
  quotes: new Set(["'", '"', "`"]),
  operators: new Set(["=", "+", "-", "*", "/", "!", "&", "|", "%", "^", "~"]),
  punct: new Set([";", ":", ",", "."]),
  whitespace: new Set([" ", "\n", "\t"])
};

function analyzeWeakness(snippet, typed) {
  const weak = { brackets: 0, quotes: 0, operators: 0, punct: 0, whitespace: 0, other: 0 };
  let totalWrong = 0;

  for (let i = 0; i < typed.length; i++) {
    if (typed[i] !== snippet[i]) {
      totalWrong++;
      const exp = snippet[i];

      if (SYMBOL_GROUPS.brackets.has(exp)) weak.brackets++;
      else if (SYMBOL_GROUPS.quotes.has(exp)) weak.quotes++;
      else if (SYMBOL_GROUPS.operators.has(exp)) weak.operators++;
      else if (SYMBOL_GROUPS.punct.has(exp)) weak.punct++;
      else if (SYMBOL_GROUPS.whitespace.has(exp)) weak.whitespace++;
      else weak.other++;
    }
  }
  weak.totalWrong = totalWrong;
  return weak;
}

function showWeakness(weak) {
  weaknessBox.innerHTML = "";
  const items = [
    { key: "brackets", label: "Brackets {} () [] <>"},
    { key: "quotes", label: "Quotes ' \" `"},
    { key: "operators", label: "Operators = + - * / ! & |"},
    { key: "punct", label: "Punctuation ; : , ."},
    { key: "whitespace", label: "Whitespace / Indent"},
    { key: "other", label: "Others"}
  ];
  const total = Math.max(weak.totalWrong, 1);

  items.forEach(it => {
    const value = weak[it.key];
    const percent = Math.round((value / total) * 100);

    const row = document.createElement("div");
    row.className = "wItem";
    row.innerHTML = `
      <div>${it.label}</div>
      <div class="wBar"><div class="wFill" style="width:${percent}%"></div></div>
      <div><b>${value}</b></div>
    `;
    weaknessBox.appendChild(row);
  });
}

function renderWeakChips(weak){
  weakChips.innerHTML = "";
  const pairs = [
    ["{}", weak.brackets],
    ["''", weak.quotes],
    ["op", weak.operators],
    [";:", weak.punct],
    ["ws", weak.whitespace]
  ];
  pairs.sort((a,b)=>b[1]-a[1]);

  pairs.slice(0, 3).forEach(([label,val])=>{
    const div = document.createElement("div");
    div.className = "chip";
    div.textContent = `${label} ${val}`;
    weakChips.appendChild(div);
  });
}

// ===================== CONSISTENCY =====================
function consistencyScore(history) {
  if (history.length < 3) return 0;
  const avg = history.reduce((a,b)=>a+b,0)/history.length;
  if (avg === 0) return 0;
  const variance = history.reduce((s,x)=>s+(x-avg)**2,0)/history.length;
  const std = Math.sqrt(variance);
  let score = 100 - Math.min(100, (std / avg) * 140);
  return Math.max(0, Math.min(100, Math.round(score)));
}

// ===================== SNIPPETS =====================
// IMPORTANT: Paste the same "snippets" object from V3 here.
// It must include: snippets.js.easy/medium/hard etc.
const snippets  = {
  js: {
    easy: [
`function add(a, b) {
  return a + b;
}

console.log(add(2, 3));`,
`const name = "Kishan";
console.log(name.toUpperCase());`,
`let total = 0;
for (let i = 1; i <= 5; i++) total += i;
console.log(total);`,
`const arr = [1, 2, 3];
console.log(arr.map(x => x * 2));`,
`function isEven(n) {
  return n % 2 === 0;
}
console.log(isEven(10));`,
`const user = { id: 1, role: "dev" };
console.log(user.role);`,
`let s = "hello";
console.log(s.slice(1, 4));`,
`const nums = [3, 1, 2];
nums.sort((a, b) => a - b);
console.log(nums);`,
`function greet(x = "world") {
  return "Hi " + x;
}
console.log(greet());`,
`const set = new Set([1, 1, 2]);
console.log(set.size);`
    ],
    medium: [
`function freqMap(s) {
  const map = {};
  for (const ch of s) map[ch] = (map[ch] || 0) + 1;
  return map;
}
console.log(freqMap("banana"));`,
`const nums = [1, 2, 3, 4];
const res = nums.filter(x => x % 2 === 0).reduce((a, b) => a + b, 0);
console.log(res);`,
`function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
console.log(chunk([1,2,3,4,5], 2));`,
`function unique(arr) {
  return [...new Set(arr)];
}
console.log(unique([1,1,2,3,3]));`,
`function flatten(a) {
  return a.reduce((p, c) => p.concat(c), []);
}
console.log(flatten([[1,2],[3,4]]));`,
`function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}
console.log(twoSum([2,7,11,15], 9));`,
`const obj = { a: 1, b: 2, c: 3 };
const entries = Object.entries(obj).map(([k, v]) => k + ":" + v);
console.log(entries.join(", "));`,
`function isPalindrome(s) {
  s = s.replace(/\\W/g, "").toLowerCase();
  return s === [...s].reverse().join("");
}
console.log(isPalindrome("A man, a plan, a canal: Panama"));`,
`function range(n) {
  return Array.from({ length: n }, (_, i) => i);
}
console.log(range(7));`,
`const api = { ok: true, data: [{ id: 1 }, { id: 2 }] };
console.log(api?.data?.[0]?.id ?? -1);`
    ],
    hard: [
`async function fetchJSON(url) {
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return await res.json();
}`,
`function debounce(fn, delay = 300) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}`,
`function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    const k = JSON.stringify(args);
    if (cache.has(k)) return cache.get(k);
    const v = fn(...args);
    cache.set(k, v);
    return v;
  };
}`,
`function deepClone(x) {
  if (x === null || typeof x !== "object") return x;
  if (Array.isArray(x)) return x.map(deepClone);
  const out = {};
  for (const k in x) out[k] = deepClone(x[k]);
  return out;
}`,
`function topK(nums, k) {
  nums.sort((a, b) => b - a);
  return nums.slice(0, k);
}
console.log(topK([5,1,9,3,7], 3));`,
`function parseQuery(q) {
  return Object.fromEntries(new URLSearchParams(q));
}
console.log(parseQuery("a=1&b=2"));`,
`function quickSort(a) {
  if (a.length <= 1) return a;
  const pivot = a[a.length - 1];
  const left = a.slice(0, -1).filter(x => x <= pivot);
  const right = a.slice(0, -1).filter(x => x > pivot);
  return [...quickSort(left), pivot, ...quickSort(right)];
}
console.log(quickSort([4,2,7,1]));`,
`const store = {
  users: [{ id: 1, name: "A" }, { id: 2, name: "B" }],
  find(id) { return this.users.find(u => u.id === id); }
};
console.log(store.find(2));`,
`function pipe(...fns) {
  return (x) => fns.reduce((v, f) => f(v), x);
}
const add1 = x => x + 1;
const sq = x => x * x;
console.log(pipe(add1, sq)(4));`,
`function safeJSON(str) {
  try { return JSON.parse(str); }
  catch { return null; }
}
console.log(safeJSON("{\\"a\\":1}"));`
    ]
  },

  python: {
    easy: [
`def add(a, b):
  return a + b

print(add(2, 3))`,
`name = "Kishan"
print(name.lower())`,
`total = 0
for i in range(1, 6):
  total += i
print(total)`,
`arr = [1, 2, 3]
print([x * 2 for x in arr])`,
`def is_even(n):
  return n % 2 == 0

print(is_even(10))`,
`user = {"id": 1, "role": "dev"}
print(user["role"])`,
`s = "hello"
print(s[1:4])`,
`nums = [3, 1, 2]
nums.sort()
print(nums)`,
`def greet(x="world"):
  return "Hi " + x

print(greet())`,
`st = set([1, 1, 2])
print(len(st))`
    ],
    medium: [
`def freq_map(s):
  d = {}
  for ch in s:
    d[ch] = d.get(ch, 0) + 1
  return d

print(freq_map("banana"))`,
`nums = [1, 2, 3, 4]
res = sum([x for x in nums if x % 2 == 0])
print(res)`,
`def chunk(arr, size):
  out = []
  for i in range(0, len(arr), size):
    out.append(arr[i:i+size])
  return out

print(chunk([1,2,3,4,5], 2))`,
`def unique(arr):
  return list(set(arr))

print(unique([1,1,2,3,3]))`,
`def flatten(a):
  out = []
  for x in a:
    out += x
  return out

print(flatten([[1,2],[3,4]]))`,
`def two_sum(nums, target):
  seen = {}
  for i, x in enumerate(nums):
    need = target - x
    if need in seen:
      return [seen[need], i]
    seen[x] = i
  return []

print(two_sum([2,7,11,15], 9))`,
`obj = {"a": 1, "b": 2, "c": 3}
pairs = [f"{k}:{v}" for k, v in obj.items()]
print(", ".join(pairs))`,
`def is_palindrome(s):
  s = "".join([c.lower() for c in s if c.isalnum()])
  return s == s[::-1]

print(is_palindrome("A man, a plan, a canal: Panama"))`,
`def range_list(n):
  return [i for i in range(n)]

print(range_list(7))`,
`api = {"ok": True, "data": [{"id": 1}, {"id": 2}]}
print(api.get("data", [{}])[0].get("id", -1))`
    ],
    hard: [
`import re

def is_valid_email(s):
  p = r"^[\\w\\.-]+@[\\w\\.-]+\\.\\w+$"
  return re.match(p, s) is not None

print(is_valid_email("a.b@test.com"))`,
`def memoize(fn):
  cache = {}
  def wrapper(*args):
    if args in cache:
      return cache[args]
    cache[args] = fn(*args)
    return cache[args]
  return wrapper`,
`def quick_sort(a):
  if len(a) <= 1:
    return a
  pivot = a[-1]
  left = [x for x in a[:-1] if x <= pivot]
  right = [x for x in a[:-1] if x > pivot]
  return quick_sort(left) + [pivot] + quick_sort(right)

print(quick_sort([4,2,7,1]))`,
`def deep_clone(x):
  if isinstance(x, dict):
    return {k: deep_clone(v) for k, v in x.items()}
  if isinstance(x, list):
    return [deep_clone(v) for v in x]
  return x`,
`def top_k(nums, k):
  return sorted(nums, reverse=True)[:k]

print(top_k([5,1,9,3,7], 3))`,
`def parse_query(q):
  out = {}
  for part in q.split("&"):
    k, v = part.split("=")
    out[k] = v
  return out

print(parse_query("a=1&b=2"))`,
`def longest_word(s):
  words = s.split()
  return max(words, key=len)

print(longest_word("we build codetype v3 now"))`,
`def safe_int(x):
  try:
    return int(x)
  except:
    return None

print(safe_int("10"))`,
`def merge(a, b):
  i = j = 0
  out = []
  while i < len(a) and j < len(b):
    if a[i] <= b[j]:
      out.append(a[i]); i += 1
    else:
      out.append(b[j]); j += 1
  return out + a[i:] + b[j:]

print(merge([1,3,5], [2,4,6]))`,
`def rotate(nums, k):
  k %= len(nums)
  return nums[-k:] + nums[:-k]

print(rotate([1,2,3,4,5], 2))`
    ]
  },

  java: {
    easy: [
`class Main {
  static int add(int a, int b) { return a + b; }
  public static void main(String[] args) {
    System.out.println(add(2, 3));
  }
}`,
`class Main {
  public static void main(String[] args) {
    String name = "Kishan";
    System.out.println(name.toLowerCase());
  }
}`,
`class Main {
  public static void main(String[] args) {
    int total = 0;
    for (int i = 1; i <= 5; i++) total += i;
    System.out.println(total);
  }
}`,
`class Main {
  public static void main(String[] args) {
    int[] a = {1,2,3};
    for (int x : a) System.out.print(x * 2 + " ");
  }
}`,
`class Main {
  static boolean isEven(int n) { return n % 2 == 0; }
  public static void main(String[] args) {
    System.out.println(isEven(10));
  }
}`,
`class Main {
  public static void main(String[] args) {
    java.util.Map<String,Integer> m = new java.util.HashMap<>();
    m.put("id", 1);
    System.out.println(m.get("id"));
  }
}`,
`class Main {
  public static void main(String[] args) {
    String s = "hello";
    System.out.println(s.substring(1, 4));
  }
}`,
`class Main {
  public static void main(String[] args) {
    int[] nums = {3,1,2};
    java.util.Arrays.sort(nums);
    System.out.println(java.util.Arrays.toString(nums));
  }
}`,
`class Main {
  static String greet(String x) { return "Hi " + x; }
  public static void main(String[] args) {
    System.out.println(greet("world"));
  }
}`,
`class Main {
  public static void main(String[] args) {
    java.util.Set<Integer> st = new java.util.HashSet<>();
    st.add(1); st.add(1); st.add(2);
    System.out.println(st.size());
  }
}`
    ],
    medium: [
`import java.util.*;

class Main {
  static Map<Character,Integer> freq(String s) {
    Map<Character,Integer> m = new HashMap<>();
    for (char c : s.toCharArray()) m.put(c, m.getOrDefault(c, 0) + 1);
    return m;
  }
  public static void main(String[] args) {
    System.out.println(freq("banana"));
  }
}`,
`import java.util.*;

class Main {
  public static void main(String[] args) {
    int[] nums = {1,2,3,4};
    int sum = 0;
    for (int x : nums) if (x % 2 == 0) sum += x;
    System.out.println(sum);
  }
}`,
`import java.util.*;

class Main {
  static List<int[]> chunk(int[] a, int size) {
    List<int[]> out = new ArrayList<>();
    for (int i = 0; i < a.length; i += size) {
      out.add(Arrays.copyOfRange(a, i, Math.min(a.length, i + size)));
    }
    return out;
  }
}`,
`import java.util.*;

class Main {
  static int[] unique(int[] a) {
    Set<Integer> set = new HashSet<>();
    for (int x : a) set.add(x);
    int[] out = new int[set.size()];
    int i = 0;
    for (int x : set) out[i++] = x;
    return out;
  }
}`,
`import java.util.*;

class Main {
  static List<Integer> flatten(List<List<Integer>> a) {
    List<Integer> out = new ArrayList<>();
    for (List<Integer> x : a) out.addAll(x);
    return out;
  }
}`,
`import java.util.*;

class Main {
  static int[] twoSum(int[] nums, int target) {
    Map<Integer,Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
      int need = target - nums[i];
      if (seen.containsKey(need)) return new int[]{seen.get(need), i};
      seen.put(nums[i], i);
    }
    return new int[]{-1,-1};
  }
}`,
`import java.util.*;

class Main {
  public static void main(String[] args) {
    Map<String,Integer> obj = Map.of("a",1,"b",2,"c",3);
    List<String> out = new ArrayList<>();
    for (var e : obj.entrySet()) out.add(e.getKey() + ":" + e.getValue());
    System.out.println(String.join(", ", out));
  }
}`,
`class Main {
  static boolean isPalindrome(String s) {
    s = s.replaceAll("\\\\W", "").toLowerCase();
    return new StringBuilder(s).reverse().toString().equals(s);
  }
}`,
`class Main {
  static int[] range(int n) {
    int[] a = new int[n];
    for (int i = 0; i < n; i++) a[i] = i;
    return a;
  }
}`,
`class Main {
  public static void main(String[] args) {
    Integer id = null;
    System.out.println(id != null ? id : -1);
  }
}`
    ],
    hard: [
`import java.util.*;

class Main {
  static int binSearch(int[] arr, int x) {
    int l = 0, r = arr.length - 1;
    while (l <= r) {
      int m = l + (r - l) / 2;
      if (arr[m] == x) return m;
      if (arr[m] < x) l = m + 1;
      else r = m - 1;
    }
    return -1;
  }
}`,
`import java.util.*;

class Main {
  static int[] topK(int[] nums, int k) {
    Arrays.sort(nums);
    int[] out = new int[k];
    for (int i = 0; i < k; i++) out[i] = nums[nums.length - 1 - i];
    return out;
  }
}`,
`import java.util.*;

class Main {
  static Map<String,String> parseQuery(String q) {
    Map<String,String> out = new HashMap<>();
    for (String part : q.split("&")) {
      String[] kv = part.split("=");
      out.put(kv[0], kv[1]);
    }
    return out;
  }
}`,
`class Main {
  static String safeUpper(String s) {
    try { return s.toUpperCase(); }
    catch (Exception e) { return null; }
  }
}`,
`import java.util.*;

class Main {
  static int[] merge(int[] a, int[] b) {
    int i = 0, j = 0, k = 0;
    int[] out = new int[a.length + b.length];
    while (i < a.length && j < b.length) {
      if (a[i] <= b[j]) out[k++] = a[i++];
      else out[k++] = b[j++];
    }
    while (i < a.length) out[k++] = a[i++];
    while (j < b.length) out[k++] = b[j++];
    return out;
  }
}`,
`class Main {
  static int[] rotate(int[] nums, int k) {
    int n = nums.length;
    k %= n;
    int[] out = new int[n];
    for (int i = 0; i < n; i++) out[(i + k) % n] = nums[i];
    return out;
  }
}`,
`class Main {
  static int longestWord(String s) {
    String[] w = s.split("\\\\s+");
    int best = 0;
    for (String x : w) best = Math.max(best, x.length());
    return best;
  }
}`,
`class Main {
  static boolean isValidEmail(String s) {
    return s.matches("^[\\\\w\\\\.-]+@[\\\\w\\\\.-]+\\\\.\\\\w+$");
  }
}`,
`import java.util.*;

class Main {
  static int[] prefixSum(int[] a) {
    int[] p = new int[a.length];
    int s = 0;
    for (int i = 0; i < a.length; i++) {
      s += a[i];
      p[i] = s;
    }
    return p;
  }
}`,
`class Main {
  static String reverseWords(String s) {
    String[] a = s.trim().split("\\\\s+");
    StringBuilder out = new StringBuilder();
    for (int i = a.length - 1; i >= 0; i--) {
      out.append(a[i]);
      if (i != 0) out.append(" ");
    }
    return out.toString();
  }
}`
    ]
  },

  cpp: {
    easy: [
`#include <iostream>
using namespace std;

int main() {
  cout << 2 + 3 << endl;
  return 0;
}`,
`#include <iostream>
using namespace std;

int main() {
  string name = "Kishan";
  cout << name << endl;
  return 0;
}`,
`#include <iostream>
using namespace std;

int main() {
  int total = 0;
  for (int i = 1; i <= 5; i++) total += i;
  cout << total << endl;
  return 0;
}`,
`#include <iostream>
using namespace std;

int main() {
  int a[] = {1,2,3};
  for (int x : a) cout << x * 2 << " ";
  return 0;
}`,
`#include <iostream>
using namespace std;

bool isEven(int n) { return n % 2 == 0; }

int main() {
  cout << isEven(10) << endl;
  return 0;
}`,
`#include <iostream>
#include <map>
using namespace std;

int main() {
  map<string,int> m;
  m["id"] = 1;
  cout << m["id"] << endl;
  return 0;
}`,
`#include <iostream>
using namespace std;

int main() {
  string s = "hello";
  cout << s.substr(1, 3) << endl;
  return 0;
}`,
`#include <iostream>
#include <algorithm>
using namespace std;

int main() {
  int nums[] = {3,1,2};
  sort(nums, nums + 3);
  for (int x : nums) cout << x << " ";
  return 0;
}`,
`#include <iostream>
using namespace std;

string greet(string x="world") { return "Hi " + x; }

int main() {
  cout << greet() << endl;
  return 0;
}`,
`#include <iostream>
#include <set>
using namespace std;

int main() {
  set<int> st = {1,1,2};
  cout << st.size() << endl;
  return 0;
}`
    ],
    medium: [
`#include <bits/stdc++.h>
using namespace std;

map<char,int> freq(string s) {
  map<char,int> m;
  for (char c : s) m[c]++;
  return m;
}

int main() {
  auto m = freq("banana");
  cout << m['a'] << endl;
}`,
`#include <bits/stdc++.h>
using namespace std;

int main() {
  vector<int> nums = {1,2,3,4};
  int sum = 0;
  for (int x : nums) if (x % 2 == 0) sum += x;
  cout << sum << endl;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<vector<int>> chunk(vector<int> a, int size) {
  vector<vector<int>> out;
  for (int i = 0; i < (int)a.size(); i += size) {
    vector<int> part;
    for (int j = i; j < min((int)a.size(), i + size); j++) part.push_back(a[j]);
    out.push_back(part);
  }
  return out;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> uniqueVec(vector<int> a) {
  sort(a.begin(), a.end());
  a.erase(unique(a.begin(), a.end()), a.end());
  return a;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> flatten(vector<vector<int>> a) {
  vector<int> out;
  for (auto &x : a) for (int v : x) out.push_back(v);
  return out;
}`,
`#include <bits/stdc++.h>
using namespace std;

pair<int,int> twoSum(vector<int> nums, int target) {
  unordered_map<int,int> seen;
  for (int i = 0; i < (int)nums.size(); i++) {
    int need = target - nums[i];
    if (seen.count(need)) return {seen[need], i};
    seen[nums[i]] = i;
  }
  return {-1,-1};
}`,
`#include <bits/stdc++.h>
using namespace std;

bool isPalindrome(string s) {
  string t = "";
  for (char c : s) if (isalnum(c)) t += (char)tolower(c);
  string r = t;
  reverse(r.begin(), r.end());
  return t == r;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> rangeVec(int n) {
  vector<int> a(n);
  iota(a.begin(), a.end(), 0);
  return a;
}`,
`#include <bits/stdc++.h>
using namespace std;

int main() {
  map<string,int> obj = {{"a",1},{"b",2},{"c",3}};
  for (auto &e : obj) cout << e.first << ":" << e.second << " ";
}`,
`#include <bits/stdc++.h>
using namespace std;

int safeInt(string x) {
  try { return stoi(x); }
  catch (...) { return -1; }
}`
    ],
    hard: [
`#include <bits/stdc++.h>
using namespace std;

int binSearch(vector<int> a, int x) {
  int l = 0, r = (int)a.size() - 1;
  while (l <= r) {
    int m = l + (r - l) / 2;
    if (a[m] == x) return m;
    if (a[m] < x) l = m + 1;
    else r = m - 1;
  }
  return -1;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> topK(vector<int> a, int k) {
  sort(a.begin(), a.end(), greater<int>());
  a.resize(k);
  return a;
}`,
`#include <bits/stdc++.h>
using namespace std;

map<string,string> parseQuery(string q) {
  map<string,string> out;
  stringstream ss(q);
  string part;
  while (getline(ss, part, '&')) {
    auto pos = part.find('=');
    out[part.substr(0, pos)] = part.substr(pos + 1);
  }
  return out;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> mergeVec(vector<int> a, vector<int> b) {
  vector<int> out;
  int i = 0, j = 0;
  while (i < (int)a.size() && j < (int)b.size()) {
    if (a[i] <= b[j]) out.push_back(a[i++]);
    else out.push_back(b[j++]);
  }
  while (i < (int)a.size()) out.push_back(a[i++]);
  while (j < (int)b.size()) out.push_back(b[j++]);
  return out;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> rotateVec(vector<int> a, int k) {
  int n = a.size();
  k %= n;
  rotate(a.rbegin(), a.rbegin() + k, a.rend());
  return a;
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> prefixSum(vector<int> a) {
  vector<int> p(a.size());
  int s = 0;
  for (int i = 0; i < (int)a.size(); i++) {
    s += a[i];
    p[i] = s;
  }
  return p;
}`,
`#include <bits/stdc++.h>
using namespace std;

string reverseWords(string s) {
  stringstream ss(s);
  vector<string> w;
  string x;
  while (ss >> x) w.push_back(x);
  reverse(w.begin(), w.end());
  string out = "";
  for (int i = 0; i < (int)w.size(); i++) {
    out += w[i];
    if (i + 1 != (int)w.size()) out += " ";
  }
  return out;
}`,
`#include <bits/stdc++.h>
using namespace std;

bool isValidEmail(string s) {
  const regex p("^[\\\\w\\\\.-]+@[\\\\w\\\\.-]+\\\\.\\\\w+$");
  return regex_match(s, p);
}`,
`#include <bits/stdc++.h>
using namespace std;

vector<int> quickSort(vector<int> a) {
  if (a.size() <= 1) return a;
  int pivot = a.back();
  vector<int> left, right;
  for (int i = 0; i < (int)a.size() - 1; i++) {
    if (a[i] <= pivot) left.push_back(a[i]);
    else right.push_back(a[i]);
  }
  left = quickSort(left);
  right = quickSort(right);
  left.push_back(pivot);
  left.insert(left.end(), right.begin(), right.end());
  return left;
}`,
`#include <bits/stdc++.h>
using namespace std;

string safeUpper(string s) {
  for (char &c : s) c = toupper(c);
  return s;
}`
    ]
  }
}; 

// ===================== STATE =====================
let timer = null;
let timeLeft = 60;
let started = false;

let currentSnippet = "";
let currentSnippetsList = [];
let snippetIndex = 0;

let totalErrors = 0;
let streak = 0;

let wpmHistory = [];
let lastStats = { wpm: 0, acc: 100, errors: 0, chars: 0, cons: 0 };
let lastWeakness = null;

// ===================== SNIPPET CONTROL =====================
function loadSnippetsForCurrent() {
  const lang = languageSelect.value;
  const diff = difficultySelect.value;

  currentSnippetsList = snippets[lang][diff];
  snippetIndex = Math.floor(Math.random() * currentSnippetsList.length);

  currentSnippet = currentSnippetsList[snippetIndex];
  typingArea.value = "";
  renderSnippet(currentSnippet, "");
}

function nextSnippet() {
  if (!currentSnippetsList.length) loadSnippetsForCurrent();
  snippetIndex = (snippetIndex + 1) % currentSnippetsList.length;
  currentSnippet = currentSnippetsList[snippetIndex];

  typingArea.value = "";
  renderSnippet(currentSnippet, "");
  streak = 0;
  streakEl.textContent = streak;
}

function renderSnippet(snippet, typed = "") {
  codeBox.innerHTML = "";
  for (let i = 0; i < snippet.length; i++) {
    const span = document.createElement("span");
    const expected = snippet[i];
    const actual = typed[i];

    if (actual == null) {
      span.textContent = expected;
      if (i === typed.length) span.classList.add("active");
    } else if (actual === expected) {
      span.textContent = expected;
      span.classList.add("correct");
    } else {
      span.textContent = expected;
      span.classList.add("wrong");
    }
    codeBox.appendChild(span);
  }
}

// ===================== TIMER =====================
function startTimer(){
  if (timer) return;

  timer = setInterval(()=>{
    timeLeft--;
    timeLeftEl.textContent = timeLeft;

    const total = parseInt(timeSelect.value);
    const done = total - timeLeft;
    const percent = Math.max(0, Math.min(100, (done / total) * 100));
    progressFill.style.width = percent + "%";

    if (timeLeft <= 0) endTest();
  }, 1000);
}

function resetNumbersUI(){
  wpmEl.textContent = "0";
  accEl.textContent = "100%";
  errEl.textContent = "0";
  streakEl.textContent = "0";
  progressFill.style.width = "0%";
  progressText.textContent = "Ready";
  weakChips.innerHTML = "";
}

// ===================== CORE STATS =====================
function calculateStats() {
  const typed = typingArea.value;
  const totalChars = typed.length;

  let correct = 0;
  let errors = 0;

  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === currentSnippet[i]) correct++;
    else errors++;
  }

  totalErrors = errors;

  // strict mode blocks wrong last char
  if (strictModeEl.checked && typed.length > 0) {
    const i = typed.length - 1;
    if (typed[i] !== currentSnippet[i]) {
      typingArea.value = typed.slice(0, -1);
      return;
    }
  }

  const minutes = (parseInt(timeSelect.value) - timeLeft) / 60;
  const wpm = minutes > 0 ? Math.round((totalChars / 5) / minutes) : 0;
  const accuracy = totalChars > 0 ? Math.round((correct / totalChars) * 100) : 100;

  wpmEl.textContent = wpm;
  accEl.textContent = accuracy + "%";
  errEl.textContent = errors;

  // streak
  if (totalChars > 0) {
    const lastIndex = totalChars - 1;
    if (typingArea.value[lastIndex] === currentSnippet[lastIndex]) streak++;
    else streak = 0;
  } else streak = 0;

  streakEl.textContent = streak;

  // progress text
  progressText.textContent = started ? "Typing..." : "Ready";

  // history for consistency
  wpmHistory.push(wpm);
  if (wpmHistory.length > 120) wpmHistory.shift();
  const cons = consistencyScore(wpmHistory);

  lastStats = { wpm, acc: accuracy, errors, chars: totalChars, cons };
  lastWeakness = analyzeWeakness(currentSnippet, typingArea.value);

  // interactive weakness chips
  renderWeakChips(lastWeakness);
}

// ===================== START / RESET / END =====================
function setModeTag(){
  const diff = cap(difficultySelect.value);
  const mode = strictModeEl.checked ? "Strict" : "Normal";
  modeTag.textContent = `${diff} • ${mode}`;
}

function startTest(){
  // hide hero for app feel
  hero.style.display = "none";

  typingArea.disabled = false;
  typingArea.placeholder = "Start typing...";
  typingArea.focus();

  timeLeft = parseInt(timeSelect.value);
  timeLeftEl.textContent = timeLeft;

  started = false;
  streak = 0;
  totalErrors = 0;
  wpmHistory = [];

  resetNumbersUI();
  setModeTag();
  loadSnippetsForCurrent();
}

function restartTest(){
  clearInterval(timer);
  timer = null;
  startTest();
}

function endTest(){
  clearInterval(timer);
  timer = null;
  typingArea.blur();
  typingArea.disabled = true;

  finalWpm.textContent = lastStats.wpm;
  finalAcc.textContent = lastStats.acc + "%";
  finalErr.textContent = lastStats.errors;
  finalChars.textContent = lastStats.chars;

  finalLang.textContent = langLabel(languageSelect.value);
  finalDiff.textContent = cap(difficultySelect.value);
  finalMode.textContent = strictModeEl.checked ? "Strict" : "Normal";
  finalCons.textContent = lastStats.cons + "%";

  showWeakness(lastWeakness || analyzeWeakness(currentSnippet, typingArea.value));
  updatePBIfNeeded();

  resultCard.classList.remove("hidden");
}

// ===================== LEADERBOARD =====================
function loadBoard() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveBoard(board) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
}

function loadPB() {
  try { return JSON.parse(localStorage.getItem(PB_KEY) || '{"bestWpm":0,"bestAcc":0,"bestCons":0}'); }
  catch { return { bestWpm: 0, bestAcc: 0, bestCons: 0 }; }
}
function savePB(pb) { localStorage.setItem(PB_KEY, JSON.stringify(pb)); }

function updatePBIfNeeded(){
  const pb = loadPB();
  let changed = false;

  if (lastStats.wpm > pb.bestWpm) { pb.bestWpm = lastStats.wpm; changed = true; }
  if (lastStats.acc > pb.bestAcc) { pb.bestAcc = lastStats.acc; changed = true; }
  if (lastStats.cons > pb.bestCons) { pb.bestCons = lastStats.cons; changed = true; }

  if (changed) savePB(pb);
  renderPB();
}

function renderPB(){
  const pb = loadPB();
  bestWpmEl.textContent = pb.bestWpm;
  bestAccEl.textContent = pb.bestAcc + "%";
  bestConsEl.textContent = pb.bestCons + "%";
}

function renderBoard(){
  const board = loadBoard();
  const langFilter = boardLang.value;
  const diffFilter = boardDiff.value;

  const filtered = board.filter(x=>{
    const okLang = langFilter === "all" || x.lang === langFilter;
    const okDiff = diffFilter === "all" || x.diff === diffFilter;
    return okLang && okDiff;
  });

  leaderboardEl.innerHTML = "";

  if (filtered.length === 0) {
    leaderboardEl.innerHTML = `<div style="color:var(--muted);font-size:13px;font-weight:900;">No scores yet ✅</div>`;
    return;
  }

  filtered.slice(0, 10).forEach((item, idx)=>{
    const div = document.createElement("div");
    div.className = "lbItem";
    div.innerHTML = `
      <div class="lbLeft">
        <div><b>#${idx + 1}</b> ${item.lang} • ${cap(item.diff)} • ${item.mode} • ${item.time}s</div>
        <div>Acc: ${item.acc}% • Cons: ${item.cons}% • Err: ${item.errors}</div>
        <div style="opacity:.72">${item.date}</div>
      </div>
      <div class="lbRight">${item.wpm} CWPM</div>
    `;
    leaderboardEl.appendChild(div);
  });
}

function saveLastScore(){
  const board = loadBoard();

  const entry = {
    wpm: lastStats.wpm,
    acc: lastStats.acc,
    errors: lastStats.errors,
    cons: lastStats.cons,
    time: parseInt(timeSelect.value),
    lang: langLabel(languageSelect.value),
    diff: difficultySelect.value,
    mode: strictModeEl.checked ? "Strict" : "Normal",
    date: new Date().toLocaleString()
  };

  board.push(entry);
  board.sort((a,b)=>b.wpm - a.wpm);
  saveBoard(board);
  renderBoard();
}

// ===================== SHARE AS IMAGE (NO LIBS) =====================
// Create image from DOM using SVG foreignObject trick
async function shareAsImage(){
  // build share card content
  const line = `${lastStats.wpm} CWPM • ${lastStats.acc}% Acc • ${lastStats.cons}% Cons`;
  const small = `${langLabel(languageSelect.value)} • ${cap(difficultySelect.value)} • ${strictModeEl.checked ? "Strict" : "Normal"} • ${timeSelect.value}s`;

  shareLine.textContent = line;
  shareSmall.textContent = small;
  shareCard.classList.remove("hidden");

  // Create SVG containing shareCard HTML
  const node = shareCard;
  const rect = node.getBoundingClientRect();
  const w = Math.ceil(rect.width);
  const h = Math.ceil(rect.height);

  const data = new XMLSerializer().serializeToString(node);
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml">
        ${data}
      </div>
    </foreignObject>
  </svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    canvas.toBlob((pngBlob)=>{
      const a = document.createElement("a");
      a.href = URL.createObjectURL(pngBlob);
      a.download = "codetype-result.png";
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");

    shareCard.classList.add("hidden");
  };

  img.src = url;
}

// ===================== THEME =====================
function loadTheme(){
  const theme = localStorage.getItem(THEME_KEY) || "dark";
  html.setAttribute("data-theme", theme);
}
function toggleTheme(){
  const cur = html.getAttribute("data-theme") || "dark";
  const next = cur === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
}

// ===================== SOUND PREF =====================
function loadSound(){
  soundEnabled = localStorage.getItem(SOUND_KEY) === "1";
  soundToggle.checked = soundEnabled;
}
function setSound(v){
  soundEnabled = v;
  localStorage.setItem(SOUND_KEY, v ? "1" : "0");
}

// ===================== EVENTS =====================
toggleThemeBtn.addEventListener("click", toggleTheme);

soundToggle.addEventListener("change", (e)=>{
  setSound(e.target.checked);
});

openHelp.addEventListener("click", ()=> helpModal.classList.remove("hidden"));
closeHelp.addEventListener("click", ()=> helpModal.classList.add("hidden"));

startBtn.addEventListener("click", startTest);
heroStart.addEventListener("click", startTest);
randomize.addEventListener("click", ()=>{ loadSnippetsForCurrent(); });

restartBtn.addEventListener("click", restartTest);
nextSnippetBtn.addEventListener("click", nextSnippet);

focusBtn.addEventListener("click", ()=> document.body.classList.toggle("focus"));

languageSelect.addEventListener("change", ()=> { setModeTag(); loadSnippetsForCurrent(); });
difficultySelect.addEventListener("change", ()=> { setModeTag(); loadSnippetsForCurrent(); });
timeSelect.addEventListener("change", ()=> { timeLeftEl.textContent = timeSelect.value; });
strictModeEl.addEventListener("change", setModeTag);

typingArea.addEventListener("keydown", ()=> clickSound());

typingArea.addEventListener("input", ()=>{
  if (!started){
    started = true;
    timeLeft = parseInt(timeSelect.value);
    timeLeftEl.textContent = timeLeft;
    startTimer();
  }
  renderSnippet(currentSnippet, typingArea.value);
  calculateStats();
});

closeResult.addEventListener("click", ()=> {
  resultCard.classList.add("hidden");
});

saveScoreBtn.addEventListener("click", ()=>{
  saveLastScore();
  saveScoreBtn.textContent = "Saved ✅";
  setTimeout(()=> saveScoreBtn.textContent = "Save to Leaderboard", 900);
});

shareBtn.addEventListener("click", shareAsImage);

clearBoardBtn.addEventListener("click", ()=>{
  localStorage.removeItem(STORAGE_KEY);
  renderBoard();
});

boardLang.addEventListener("change", renderBoard);
boardDiff.addEventListener("change", renderBoard);

// ===================== INIT =====================
loadTheme();
loadSound();
renderPB();
renderBoard();
setModeTag();
timeLeftEl.textContent = timeSelect.value;
progressText.textContent = "Ready";
