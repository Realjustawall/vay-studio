#define UNICODE
#include <windows.h>
static HWND status;
static int updating;
static HFONT heading;
static int scroll, height;

static void set_text(HWND control, const char *text) {
    int length = MultiByteToWideChar(CP_UTF8,0,text,-1,NULL,0);
    WCHAR *wide = malloc(length * sizeof(WCHAR));
    if (!wide) return;
    MultiByteToWideChar(CP_UTF8,0,text,-1,wide,length);
    SetWindowTextW(control,wide);
    free(wide);
}

static void refresh(int slot, HWND sender) {
    updating = 1;
    char text[64];
    format_number(text,values[slot]);
    for (size_t i = 0; i < COUNT; i++) {
        if (rows[i].slot == slot && controls[i] != sender &&
            (rows[i].kind == VAY_OUTPUT || rows[i].kind == VAY_INPUT)) set_text(controls[i],text);
    }
    set_text(status,error);
    updating = 0;
}

static HWND widget(HWND parent, LPCWSTR type, DWORD flags, int id, int x, int y, int width, HFONT font) {
    HWND child = CreateWindowW(type,L"",WS_CHILD | WS_VISIBLE | flags,x,y,width,32,
        parent,(HMENU)(INT_PTR)id,NULL,NULL);
    SendMessageW(child,WM_SETFONT,(WPARAM)font,FALSE);
    return child;
}

static void layout(HWND window) {
    updating = 1;
    HFONT font = GetStockObject(DEFAULT_GUI_FONT);
    heading = CreateFontW(-22,0,0,0,FW_BOLD,0,0,0,DEFAULT_CHARSET,0,0,0,0,L"Segoe UI");
    int y = 16;
    for (int i = 0; i < COUNT; i++, y += 38) {
        const Row *row = &rows[i];
        HWND child;
        if (row->kind == VAY_INPUT) {
            set_text(widget(window,L"STATIC",SS_NOPREFIX,0,16,y,140,font),row->label);
            child = widget(window,L"EDIT",WS_TABSTOP | WS_BORDER | ES_AUTOHSCROLL,i+1,158,y,220,font);
        } else if (row->kind >= VAY_ADD) {
            child = widget(window,L"BUTTON",WS_TABSTOP,i+1,16,y,362,font);
        } else {
            child = widget(window,L"STATIC",SS_NOPREFIX,i+1,16,y,362,row->kind == VAY_TITLE ? heading : font);
        }
        controls[i] = child;
        if (row->kind == VAY_OUTPUT || row->kind == VAY_INPUT) {
            char text[64];
            format_number(text,values[row->slot]);
            set_text(child,text);
        } else set_text(child,row->label);
        if (!i && row->kind == VAY_TITLE) set_text(window,row->label);
    }
    status = widget(window,L"STATIC",SS_NOPREFIX,0,16,y,362,font);
    height = y + 40;
    updating = 0;
}

static LRESULT CALLBACK handle(HWND window, UINT msg, WPARAM w, LPARAM l) {
    switch (msg) {
        case WM_CREATE: layout(window); return 0;
        case WM_SIZE: {
            SCROLLINFO info = {sizeof(info), SIF_RANGE | SIF_PAGE,0,height,HIWORD(l)};
            SetScrollInfo(window,SB_VERT,&info,TRUE);
            break;
        }
        case WM_MOUSEWHEEL:
        case WM_VSCROLL: {
            int target = scroll;
            if (msg == WM_MOUSEWHEEL) target -= GET_WHEEL_DELTA_WPARAM(w)/WHEEL_DELTA * 76;
            else switch (LOWORD(w)) {
                case SB_LINEUP: target -= 38; break;
                case SB_LINEDOWN: target += 38; break;
                case SB_PAGEUP: target -= 228; break;
                case SB_PAGEDOWN: target += 228; break;
                case SB_THUMBTRACK: target = HIWORD(w); break;
            }
            SetScrollPos(window,SB_VERT,target,TRUE);
            int next = GetScrollPos(window,SB_VERT);
            ScrollWindow(window,0,scroll-next,NULL,NULL);
            scroll = next;
            return 0;
        }
        case WM_COMMAND: {
            int i = LOWORD(w)-1;
            if (updating || i < 0 || i >= COUNT) break;
            const Row *row = &rows[i];
            if (row->kind == VAY_INPUT && HIWORD(w) == EN_CHANGE) {
                char text[128];
                GetWindowTextA((HWND)l,text,sizeof(text));
                input_number(row->slot,text);
            } else if (row->kind >= VAY_ADD && HIWORD(w) == BN_CLICKED) execute(row);
            else break;
            refresh(row->slot,(HWND)l);
            return 0;
        }
        case WM_DESTROY: DeleteObject(heading); PostQuitMessage(0); return 0;
    }
    return DefWindowProcW(window,msg,w,l);
}

int main(int argc, char **argv) {
    if (argc == 2 && !strcmp(argv[1],"--smoke")) { smoke(); return 0; }
    SetProcessDPIAware();
    WNDCLASSW cls = {0};
    cls.lpfnWndProc = handle;
    cls.hInstance = GetModuleHandleW(NULL);
    cls.hCursor = LoadCursorW(NULL,IDC_ARROW);
    cls.hbrBackground = (HBRUSH)(COLOR_WINDOW+1);
    cls.lpszClassName = L"VAY";
    if (!RegisterClassW(&cls)) return 1;
    HWND window = CreateWindowW(cls.lpszClassName,L"VAY",WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX | WS_VSCROLL,
        CW_USEDEFAULT,CW_USEDEFAULT,430,410,NULL,NULL,cls.hInstance,NULL);
    if (!window) return 2;
    ShowWindow(window,SW_SHOW);
    MSG message;
    while (GetMessageW(&message,NULL,0,0)>0) {
        if (!IsDialogMessageW(window,&message)) {
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
    return 0;
}
