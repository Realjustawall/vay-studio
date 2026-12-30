#include <dlfcn.h>
#include <locale.h>

#define GTK_API(X) \
    X(int, gtk_init_check, (int*,char***)) \
    X(void*, gtk_window_new, (int)) \
    X(void, gtk_window_set_title, (void*,const char*)) \
    X(void, gtk_window_set_default_size, (void*,int,int)) \
    X(void*, gtk_scrolled_window_new, (void*,void*)) \
    X(void*, gtk_box_new, (int,int)) \
    X(void, gtk_container_add, (void*,void*)) \
    X(void, gtk_box_pack_start, (void*,void*,int,int,unsigned)) \
    X(void*, gtk_label_new, (const char*)) \
    X(void, gtk_label_set_text, (void*,const char*)) \
    X(void, gtk_label_set_line_wrap, (void*,int)) \
    X(void*, gtk_button_new_with_label, (const char*)) \
    X(void*, gtk_entry_new, (void)) \
    X(const char*, gtk_entry_get_text, (void*)) \
    X(void, gtk_entry_set_text, (void*,const char*)) \
    X(unsigned long, g_signal_connect_data, (void*,const char*,void(*)(void),void*,void*,int)) \
    X(void, gtk_widget_show_all, (void*)) \
    X(void, gtk_main, (void)) \
    X(void, gtk_main_quit, (void))

#define DECLARE(result,name,args) static result (*name) args;
GTK_API(DECLARE)

static void *status;
static int updating;
static void refresh(int slot, void *sender) {
    updating = 1;
    char value[64];
    format_number(value,values[slot]);
    for (size_t i = 0; i < COUNT; i++) {
        if (rows[i].slot != slot || controls[i] == sender) continue;
        if (rows[i].kind == VAY_INPUT) gtk_entry_set_text(controls[i],value);
        if (rows[i].kind == VAY_OUTPUT) gtk_label_set_text(controls[i],value);
    }
    gtk_label_set_text(status,error);
    updating = 0;
}

static void changed(void *widget, const Row *row) {
    if (updating) return;
    if (row->kind == VAY_INPUT) input_number(row->slot,gtk_entry_get_text(widget));
    else execute(row);
    refresh(row->slot,widget);
}

int main(int argc, char **argv) {
    if (argc == 2 && !strcmp(argv[1],"--smoke")) { smoke(); return 0; }
    void *lib = dlopen("libgtk-3.so.0",RTLD_NOW);
    if (!lib) { fprintf(stderr,"%s\n",dlerror()); return 1; }
    #define LOAD(result,name,args) name = dlsym(lib,#name); if (!name) return 2;
    GTK_API(LOAD)
    if (!gtk_init_check(NULL,NULL)) { fprintf(stderr,"No graphical display available.\n"); return 3; }
    setlocale(LC_NUMERIC,"C");
    void *window = gtk_window_new(0);
    gtk_window_set_default_size(window,420,360);
    gtk_window_set_title(window,rows[0].kind == VAY_TITLE ? rows[0].label : "VAY");
    g_signal_connect_data(window,"destroy",gtk_main_quit,NULL,NULL,0);
    void *scroll = gtk_scrolled_window_new(NULL,NULL);
    void *box = gtk_box_new(1,8);
    gtk_container_add(window,scroll);
    gtk_container_add(scroll,box);
    for (size_t i = 0; i < COUNT; ++i) {
        const Row *row = &rows[i];
        void *widget;
        if (row->kind >= VAY_ADD) widget = gtk_button_new_with_label(row->label);
        else if (row->kind == VAY_INPUT) {
            gtk_box_pack_start(box,gtk_label_new(row->label),0,0,0);
            widget = gtk_entry_new();
        } else {
            widget = gtk_label_new(row->label);
            gtk_label_set_line_wrap(widget,1);
        }
        controls[i] = widget;
        gtk_box_pack_start(box,widget,0,0,0);
        if (row->kind == VAY_INPUT || row->kind >= VAY_ADD)
            g_signal_connect_data(widget,row->kind == VAY_INPUT ? "changed" : "clicked",
                (void(*)(void))changed,(void*)row,NULL,0);
    }
    status = gtk_label_new("");
    gtk_box_pack_start(box,status,0,0,0);
    for (size_t i = 0; i < sizeof(values)/sizeof(values[0]); ++i) refresh(i,NULL);
    gtk_widget_show_all(window);
    gtk_main();
    return 0;
}
