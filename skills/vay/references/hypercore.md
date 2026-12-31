# VAY Hypercore experimental Win64 profile

## Contract

Build the native compiler with native/direct/build.ps1. Its output is TEMP/vay.exe. Use diagnose, then build to a new executable path. A reduction is an entire headless entry point and consumes exactly one runtime argument. The last operand is the file worker limit. These programs use the native extension registry, not the web grammar or shared binary and model-token encodings.

    @A.Reduce{"i32","sum","file",4}

Run with a file path. Supply raw signed 32-bit integers in little-endian order without headers, 0 to 4 GiB, length divisible by four. Success returns a single JSON object with count and exact signed 64-bit sum. An empty file returns zero for both. Choose 1 through 16 workers. Start with one for small files. Benchmark storage before raising the limit. The process may use fewer workers if there are fewer 256 KiB blocks or thread creation fails.

    @A.Reduce{"i32","sum","http",1}

Run with a trusted HTTPS URL or an HTTP URL on literal 127.0.0.1. This client uses Windows WinHTTP, one synchronous GET, no proxy configuration, no redirects, no cookies or automatic HTTP authentication. Provide a 200 response with Content-Length and an unencoded binary body matching the file format. Do not expose this interface to untrusted URLs. It is not a sandbox. Windows certificate handling is unchanged. Per-operation timeouts are not a total request deadline. No retry, pooling, streaming decompression or chunked response support is claimed. Input rejection or failure returns nonzero without a result. Both variants accept --smoke for a built-in arithmetic check.

## Implementation audit

The native driver in compiler.cpp validates one bounded source, parses mnemonics directly and lowers forms into RowIR. There is no unified high-level type graph or cross-module object pipeline. The compiler embeds its MinGW path. Form assembly is passed to the GNU assembler and linker. Surface still builds C++ for each application. The new reducer uses a specialized C source module compiled at -O3. It does not require the UI or an interpreter. No application data is compiled into this reducer.

- lower.inc scans all event writes before folding exact, representable integer arithmetic on immutable operands. Any editable input, potentially written slot, fractional quotient, zero divisor or unsupported immediate remains dynamic. Labels, row order and original source indices survive. A compact mapping removes unused register storage. A single reachable SSE2 operator omits the opcode comparison. build-c preserves the unoptimized form reference.
- ../machine.c checks finite bounded integer conversion first. Nonintegral values retain the original shortest-roundtrip loop. No fast-math mode. Signed zero still formats as zero.
- bindings.inc and surface.inc emit per-type storage counts. surface.cpp uses zero-filled text and list storage only for fields needing it and indexes each owner's contiguous field range. Assignments copy active entries only. numeric.inc implements signed SSE2 sum for lists with at least eight items and a scalar tail. Surface limits are unchanged at 64 items and absolute value 99999. Each lane and the total are therefore in range. Classes are still bounded, not generic growable containers.
- kernels.def registers Reduce. reduce.c sign-extends packed i32 values into 64-bit lanes before addition. Even 2^30 copies of INT32_MIN stay in range. A separate OVERLAPPED event per worker and disjoint offsets allow concurrent reads. Each worker waits for its own operation. This is not a general async scheduler. HTTP carries up to three incomplete bytes across reads and checks length before output. Only the HTTP build imports WinHTTP.

## Reproducible measurements

Working directory native/direct, Windows 11 x64 build 22631, Intel family 6 model 186 stepping 2, GCC 16.1. Raw samples and compiler hashes are in docs/hypercore. In a clean writable benchmark directory use python hyperbench.py DIR base with the original compiler and sources, then python hyperbench.py DIR current with the candidate. Run python hyperpair.py DIR for interleaved timing. hyperbench.py and hyperpair.py need Python with psutil for the initial sampling step. The compiler defaults to TEMP/vay.exe. No CPU pinning, power policy changes or page cache eviction. Concurrent OS work is uncontrolled. The suite is exploratory and is not a cross-language ranking.

| Paired workload | Baseline ms | Candidate ms | Previous PE | New PE |
|---|---:|---:|---:|---:|
| 20,000 integer conversions | 37.861 | 0.773 | n/a | n/a |
| 1,024 scalar fields | 265.692 | 267.697 | 664064 | 163840 |
| Sparse form | 9.944 | 6.770 | 22528 | 20480 |
| Mixed arithmetic form | 7.385 | 7.452 | 29184 | 29184 |

Medians of nine measured samples per executable after one warm-up each. The integer test times the formatting loop and checksum with QueryPerformanceCounter. Other times include process creation, smoke execution, output and teardown. The sparse and mixed forms intentionally use constant operands. Their timings have high variance. The sparse candidate ranged from 6.171 to 33.774 ms. No universal runtime improvement is supported. The compiler itself grew from 539136 to 548352 bytes.

Separate five-run process sampling observed median peak working set 18448384 to 17965056 bytes for the field fixture, 3637248 to 3694592 for the sparse form and 3686400 to 3731456 for mixed. Polling can miss short processes. These are not allocator byte counts. Cold and warm starts are not distinguished here. Single observed builds for fields were 1528.91 and 1523.85 ms, sparse 138.07 and 125.24 ms, mixed 112.66 and 150.78 ms.

Run python verify_hypercore.py TEMP/vay.exe report.json. In the first recorded loopback run the same 8 MiB seeded binary was read by one worker in 17.528 ms and four in 10.953 ms (456.4 and 730.4 MiB/s). HTTP median was 54.135 ms (147.78 MiB/s), small 12-byte response 27.404 ms. Seven measurements follow one warm-up per configuration, reversing launch order. All timings include client launch, local Python HTTP server interaction where applicable, arithmetic, JSON and shutdown. No Internet, TLS throughput or raw transport benchmark. This target did not previously exist. The first four-worker cold sample was 68.195 ms and remains in io.json.

## Validation boundaries

Compare with Python exact integers and build-c. Generated boundary fixtures include negative extremes, tails, empty input, block edges, invalid lengths and malformed sources. Response tests cover a split value, redirects, malformed length and a short body. verify_local_tls.py takes the compiler and an OpenSSL executable. Its ephemeral untrusted loopback certificate test observed a handshake and refusal before GET. No certificates were installed. A trusted HTTPS endpoint, protocol negotiation, hostname mismatch and long-running behavior remain unverified.

Next prioritize a trusted TLS fixture and repeatable asynchronous cancellation tests, type-safe dynamic storage and profiling Surface rendering rather than assuming a PE reduction fixes latency. General network services, floating-point policies, GPU compute, async language syntax, portable backends, sustained load, and full competitive comparisons remain open. Do not claim those features in generated programs.
## Final gate

The first full invocation stopped when the practice overlay check reported unchanged pixels. Both isolated reruns and the complete second native run passed without assertion changes. The bounded SIMD oracle passed 6500 comparisons. The second IO run measured 536.54 and 766.17 MiB/s for one and four workers, 108.65 MiB/s loopback and 28.725 ms for the small request. Both raw IO files are included. Browser smoke passed. Repository tests remain 95/99 with four symlink EPERM errors in component-project, dataflow, facet-core and project-build. The session token did not list SeCreateSymbolicLinkPrivilege. Run on a Windows test runner provisioned for file symlinks, verify the operation using Node and repeat gate.ps1. No test was relaxed. Release blocked.
