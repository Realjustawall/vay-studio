#define _GNU_SOURCE
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <poll.h>
#include <signal.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

#define MAX_PAGE (32 * 1024 * 1024)
static volatile sig_atomic_t stopped = 0;
static void stop(int unused) { (void)unused; stopped = 1; }

static bool send_all(int fd, const char *data, size_t count) {
    while (count) {
        ssize_t sent = send(fd, data, count, MSG_NOSIGNAL);
        if (sent < 0 && errno == EINTR) continue;
        if (sent <= 0) return false;
        data += sent;
        count -= (size_t)sent;
    }
    return true;
}

static bool approved_host(const char *headers) {
    char expected[64];
    snprintf(expected, sizeof(expected), "127.0.0.1:%d", XNY_PORT);
    const char *at = strstr(headers, "\r\n");
    if (!at) return false;
    bool seen = false;
    for (at += 2; *at;) {
        const char *end = strstr(at, "\r\n");
        if (!end || end == at) break;
        if (end - at > 5 && !strncasecmp(at, "Host:", 5)) {
            const char *value = at + 5;
            while (value < end && (*value == ' ' || *value == '\t')) value++;
            if (seen || (size_t)(end - value) != strlen(expected) ||
                memcmp(value, expected, strlen(expected))) return false;
            seen = true;
        }
        at = end + 2;
    }
    return seen;
}

static void respond(int client, const char *page, size_t length) {
    const struct timeval timeout = {1, 0};
    setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));
    setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof(timeout));
    char request[8192] = {0};
    size_t read_count = 0;
    while (read_count < sizeof(request) - 1) {
        ssize_t length = recv(client, request + read_count, sizeof(request) - read_count - 1, 0);
        if (length <= 0) return;
        read_count += (size_t)length;
        if (strstr(request, "\r\n\r\n")) break;
    }
    char method[8], path[1024], protocol[16], headers[384];
    const char *status = "400 Bad Request";
    size_t size = 0;
    bool body = false;
    if (strstr(request, "\r\n\r\n") &&
        sscanf(request, "%7s %1023s %15s", method, path, protocol) == 3 &&
        !strcmp(protocol, "HTTP/1.1") && approved_host(request)) {
        if (strcmp(method, "GET") && strcmp(method, "HEAD")) status = "405 Method Not Allowed";
        else if (!strcmp(path, "/favicon.ico")) status = "204 No Content";
        else if (strcmp(path, "/")) status = "404 Not Found";
        else {
            status = "200 OK";
            size = length;
            body = !strcmp(method, "GET");
        }
    }
    int written = snprintf(headers, sizeof(headers),
        "HTTP/1.1 %s\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: %zu\r\n"
        "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n"
        "Cross-Origin-Resource-Policy: same-origin\r\nConnection: close\r\n\r\n", status, size);
    if (written > 0 && (size_t)written < sizeof(headers) && send_all(client, headers, (size_t)written) && body) {
        send_all(client, page, length);
    }
}

static char *load_page(size_t *length) {
    char path[PATH_MAX];
    ssize_t size = readlink("/proc/self/exe", path, sizeof(path) - 1);
    if (size <= 0 || (size_t)size >= sizeof(path) - 1) return NULL;
    path[size] = '\0';
    char *file = strrchr(path, '/');
    if (!file || (size_t)(file - path) + sizeof("/index.html") > sizeof(path)) return NULL;
    strcpy(file, "/index.html");
    int fd = open(path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK);
    if (fd < 0) return NULL;
    struct stat stats;
    if (fstat(fd, &stats) || !S_ISREG(stats.st_mode) || stats.st_size < 1 || stats.st_size > MAX_PAGE) {
        close(fd);
        return NULL;
    }
    *length = (size_t)stats.st_size;
    char *page = malloc(*length);
    if (!page) { close(fd); return NULL; }
    size_t offset = 0;
    while (offset < *length) {
        ssize_t got = read(fd, page + offset, *length - offset);
        if (got < 0 && errno == EINTR) continue;
        if (got <= 0) { free(page); close(fd); return NULL; }
        offset += (size_t)got;
    }
    close(fd);
    return page;
}

static void open_browser(void) {
    char app[76], profile[PATH_MAX];
    const char *base = getenv("XDG_DATA_HOME"), *home = getenv("HOME");
    if ((!base || !*base) && (!home || !*home)) _exit(126);
    int size = snprintf(profile, sizeof(profile), "--user-data-dir=%s%s/xny/%s",
        base && *base ? base : home, base && *base ? "" : "/.local/share", XNY_PROFILE);
    if (size <= 0 || (size_t)size >= sizeof(profile)) _exit(126);
    snprintf(app, sizeof(app), "--app=http://127.0.0.1:%d/", XNY_PORT);
    const char *browser = getenv("XNY_CHROMIUM");
    if (browser && *browser) execlp(browser, browser, "--no-first-run", profile, app, (char *)NULL);
    else {
        const char *candidates[] = {"chromium", "chromium-browser", "google-chrome", "google-chrome-stable"};
        for (size_t index = 0; index < sizeof(candidates) / sizeof(*candidates); ++index)
            execlp(candidates[index], candidates[index], "--no-first-run", profile, app, (char *)NULL);
    }
    fputs("Install Chromium or set XNY_CHROMIUM to a Chromium executable.\n", stderr);
    _exit(127);
}

int main(void) {
    size_t length = 0;
    char *page = load_page(&length);
    if (!page) { fputs("Cannot open the nearby index.html.\n", stderr); return 1; }
    int listener = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0);
    if (listener < 0) { perror("socket"); free(page); return 1; }
    int enabled = 1;
    setsockopt(listener, SOL_SOCKET, SO_REUSEADDR, &enabled, sizeof(enabled));
    const struct sockaddr_in local = {.sin_family=AF_INET, .sin_port=htons(XNY_PORT), .sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
    if (bind(listener, (const struct sockaddr *)&local, sizeof(local)) || listen(listener, 12)) {
        perror("XNY loopback listener"); close(listener); free(page); return 1;
    }
    struct sigaction action = {.sa_handler=stop};
    sigemptyset(&action.sa_mask);
    sigaction(SIGTERM, &action, NULL);
    sigaction(SIGINT, &action, NULL);
    pid_t child = fork();
    if (child < 0) { perror("fork"); close(listener); free(page); return 1; }
    if (child == 0) open_browser();
    printf("http://127.0.0.1:%d/\n", XNY_PORT);
    fflush(stdout);
    int status = 0;
    bool reaped = false;
    while (!stopped) {
        pid_t finished = waitpid(child, &status, WNOHANG);
        if (finished == child) { reaped = true; break; }
        if (finished < 0 && errno != EINTR) break;
        struct pollfd input = {.fd=listener, .events=POLLIN};
        int ready = poll(&input, 1, 150);
        if (ready > 0 && (input.revents & POLLIN)) {
            int client = accept4(listener, NULL, NULL, SOCK_CLOEXEC);
            if (client >= 0) { respond(client, page, length); close(client); }
        }
    }
    close(listener);
    free(page);
    if (!reaped) { kill(child, SIGTERM); return stopped ? 0 : 1; }
    return WIFEXITED(status) ? WEXITSTATUS(status) : 1;
}
