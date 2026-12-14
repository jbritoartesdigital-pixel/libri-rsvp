"""Libri Chroma Studio - MVP local. Python 3 + FFmpeg no PATH.
Não altera o original. GUI Tkinter; conversão por CLI também disponível.
"""
import argparse
import pathlib
import shutil
import subprocess
import threading
import tempfile
import os
import sys

def filters(screen, tolerance, feather, size, fps, spill):
    key = {"green":"0x00FF00","blue":"0x0000FF"}[screen]
    chain = f"fps={fps},scale={size}:{size}:force_original_aspect_ratio=decrease,format=rgba,colorkey={key}:{tolerance}:{feather}"
    if spill:
        chain += f",despill=type={screen}:mix=0.5:expand=0.05"
    return chain + ",format=bgra"

def convert(source, folder, screen="green", tolerance=.25, feather=.08, size=400, fps=15, spill=True, cancel=None, log=None):
    exe = shutil.which("ffmpeg")
    if not exe: raise RuntimeError("FFmpeg não encontrado no PATH. Instale uma versão com libwebp_anim.")
    source = pathlib.Path(source).resolve()
    folder = pathlib.Path(folder).resolve()
    if not source.is_file(): raise ValueError("Selecione um vídeo válido.")
    if screen not in ("green","blue") or not .01 <= tolerance <= 1 or not 0 <= feather <= 1 or not 128 <= size <= 720 or not 6 <= fps <= 30:
        raise ValueError("Parâmetros fora dos limites.")
    folder.mkdir(parents=True,exist_ok=True)
    output = folder / (source.stem + "-transparente.webp")
    poster = folder / (source.stem + "-poster.png")
    if output.exists() or poster.exists(): raise FileExistsError("Já existem arquivos de saída com este nome. Escolha outra pasta.")
    vf = filters(screen,tolerance,feather,size,fps,spill)
    base = [exe,"-hide_banner","-loglevel","error","-filter_threads","1","-i",str(source),"-vf",vf,"-an"]
    with tempfile.TemporaryDirectory(dir=folder,prefix=".libri-chroma-") as tmp:
        tmp = pathlib.Path(tmp)
        anim, still = tmp/"anim.webp", tmp/"poster.png"
        commands = [base+["-c:v","libwebp_anim","-lossless","1","-quality","75","-pix_fmt","bgra","-loop","0","-y",str(anim)],
                    base+["-frames:v","1","-c:v","png","-y",str(still)]]
        for label,command in zip(("Removendo fundo e codificando WebP...","Extraindo imagem de segurança..."),commands):
            if cancel and cancel.is_set(): raise InterruptedError("Processamento cancelado.")
            if log: log(label)
            with tempfile.TemporaryFile() as err:
                p = subprocess.Popen(command,stdout=subprocess.DEVNULL,stderr=err,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
                while p.poll() is None:
                    if cancel and cancel.wait(.1):
                        p.terminate()
                        try: p.wait(timeout=3)
                        except subprocess.TimeoutExpired: p.kill(); p.wait()
                        raise InterruptedError("Processamento cancelado.")
                    if cancel is None:
                        p.wait()
                if p.returncode:
                    err.seek(0); raise RuntimeError(err.read().decode(errors="replace")[-2000:] or "Falha do FFmpeg.")
        if cancel and cancel.is_set(): raise InterruptedError("Processamento cancelado.")
        # Sem substituir arquivos preexistentes; reserva os nomes de destino.
        published=[]
        try:
            for src,dst in ((anim,output),(still,poster)):
                with dst.open("xb") as f:
                    published.append(dst)
                    with src.open("rb") as inp: shutil.copyfileobj(inp,f)
        except Exception:
            for dst in published: dst.unlink(missing_ok=True)
            raise
    return output,poster

def gui():
    import tkinter as tk
    from tkinter import ttk,filedialog,messagebox
    root=tk.Tk(); root.title("Libri Chroma Studio"); root.geometry("720x740");root.minsize(620,680)
    frame=ttk.Frame(root,padding=20); frame.pack(fill="both",expand=True)
    ttk.Label(frame,text="Libri Chroma Studio",font=("Segoe UI",20,"bold")).pack(anchor="w")
    ttk.Label(frame,text="Remova verde ou azul. Seu original permanece intacto.").pack(anchor="w",pady=(0,14))
    source=tk.StringVar(); folder=tk.StringVar(); screen=tk.StringVar(value="green")
    tol=tk.DoubleVar(value=.25); feather=tk.DoubleVar(value=.08); size=tk.IntVar(value=400); fps=tk.IntVar(value=15); spill=tk.BooleanVar(value=True); status=tk.StringVar(value="Selecione um vídeo.")
    for label,var,choose in (("Vídeo",source,lambda:filedialog.askopenfilename(filetypes=[("Vídeos","*.mp4 *.mov *.webm"),("Todos","*.*")])),("Pasta de saída",folder,filedialog.askdirectory)):
        ttk.Label(frame,text=label).pack(anchor="w")
        row=ttk.Frame(frame);row.pack(fill="x",pady=(3,10));ttk.Entry(row,textvariable=var).pack(side="left",fill="x",expand=True)
        def select(v=var,f=choose):
            path=f()
            if path:
                v.set(path)
                if v is source and not folder.get(): folder.set(str(pathlib.Path(path).parent))
        ttk.Button(row,text="Escolher",command=select).pack(side="right")
    row=ttk.Frame(frame);row.pack(fill="x");ttk.Label(row,text="Cor do fundo").pack(side="left")
    ttk.Radiobutton(row,text="Verde",variable=screen,value="green").pack(side="left")
    ttk.Radiobutton(row,text="Azul",variable=screen,value="blue").pack(side="left")
    for label,var in (("Tolerância",tol),("Suavização",feather)):
        row=ttk.Frame(frame);row.pack(fill="x",pady=4);ttk.Label(row,text=label,width=14).pack(side="left")
        ttk.Scale(row,from_=0.01,to=.6,variable=var,orient="horizontal").pack(side="left",fill="x",expand=True)
        ttk.Label(row,textvariable=var,width=10).pack(side="right")
    row=ttk.Frame(frame);row.pack(fill="x",pady=5)
    ttk.Label(row,text="Tamanho máximo (px)").pack(side="left");ttk.Spinbox(row,from_=128,to=720,textvariable=size,width=5).pack(side="left")
    ttk.Label(row,text="FPS").pack(side="left",padx=8);ttk.Spinbox(row,from_=6,to=30,textvariable=fps,width=5).pack(side="left")
    ttk.Checkbutton(frame,text="Reduzir reflexos da cor do fundo",variable=spill).pack(anchor="w",pady=5)
    # Preview of a representative frame, composited over a checkerboard.
    # The source and transparent export are never modified by this preview.
    previews=ttk.Frame(frame);previews.pack(fill="x",pady=8)
    left=ttk.Label(previews,text="Original",anchor="center");left.pack(side="left",expand=True)
    right=ttk.Label(previews,text="Fundo removido",anchor="center");right.pack(side="left",expand=True)
    def preview_frames():
        try:
            if not source.get(): raise ValueError("Selecione um vídeo primeiro.")
            args=(source.get(),screen.get(),tol.get(),feather.get(),spill.get())
        except Exception as exc: status.set(str(exc));return
        preview_button.configure(state="disabled")
        def work():
            try:
                from PIL import Image, ImageTk
                import io
                exe=shutil.which("ffmpeg")
                if not exe: raise RuntimeError("FFmpeg não encontrado.")
                def frame_bytes(vf):
                    cmd=[exe,"-hide_banner","-loglevel","error","-filter_threads","1","-i",args[0],"-vf",vf,"-frames:v","1","-an","-c:v","png","-f","image2pipe","-"]
                    return subprocess.check_output(cmd,stderr=subprocess.STDOUT,timeout=30,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
                original=Image.open(io.BytesIO(frame_bytes("scale=220:160:force_original_aspect_ratio=decrease"))).convert("RGBA")
                cut=Image.open(io.BytesIO(frame_bytes(filters(args[1],args[2],args[3],220,12,args[4])))).convert("RGBA")
                cut.thumbnail((220,160));original.thumbnail((220,160))
                from PIL import ImageDraw
                canvas=Image.new("RGBA",cut.size,"#ececec");draw=ImageDraw.Draw(canvas)
                for y in range(0,cut.height,12):
                    for x in range(0,cut.width,12):
                        if (x//12+y//12)%2: draw.rectangle((x,y,x+11,y+11),fill="#bdbdbd")
                canvas.alpha_composite(cut)
                def display():
                    left.image=ImageTk.PhotoImage(original);right.image=ImageTk.PhotoImage(canvas)
                    left.configure(image=left.image,compound="top");right.configure(image=right.image,compound="top")
                    preview_button.configure(state="normal");status.set("Prévia do primeiro quadro. Ajuste e confira antes de converter.")
                root.after(0,display)
            except Exception as exc:
                def failure(message=str(exc)): status.set("Prévia: "+message);preview_button.configure(state="normal")
                root.after(0,failure)
        threading.Thread(target=work,daemon=True).start()
    preview_button=ttk.Button(frame,text="Prévia do recorte",command=preview_frames);preview_button.pack(anchor="w",pady=4)
    progress=ttk.Progressbar(frame,mode="indeterminate");progress.pack(fill="x",pady=7)
    ttk.Label(frame,textvariable=status,wraplength=590).pack(anchor="w")
    cancel=threading.Event()
    def finish(message,ok):
        progress.stop();start.configure(state="normal");stop.configure(state="disabled");status.set(message)
        if ok: messagebox.showinfo("Concluído",message)
    def run():
        try:
            if not source.get() or not folder.get(): raise ValueError("Selecione o vídeo e a pasta de saída.")
            args=(source.get(),folder.get(),screen.get(),tol.get(),feather.get(),size.get(),fps.get(),spill.get())
        except Exception as exc: status.set(str(exc));return
        cancel.clear();start.configure(state="disabled");stop.configure(state="normal");progress.start(12)
        def worker():
            try:
                out,poster=convert(*args,cancel=cancel,log=lambda s:root.after(0,status.set,s))
                root.after(0,finish,f"Pronto: {out.name} ({out.stat().st_size/1024:.0f} KB) + {poster.name}",True)
            except Exception as exc: root.after(0,finish,str(exc),False)
        threading.Thread(target=worker,daemon=True).start()
    row=ttk.Frame(frame);row.pack(fill="x",pady=12)
    start=ttk.Button(row,text="Remover fundo",command=run);start.pack(side="left")
    stop=ttk.Button(row,text="Cancelar",command=cancel.set,state="disabled");stop.pack(side="left",padx=8)
    def open_folder():
        if folder.get() and pathlib.Path(folder.get()).is_dir():
            if os.name=="nt": os.startfile(folder.get())
            else: subprocess.Popen(["xdg-open",folder.get()])
    ttk.Button(row,text="Abrir pasta",command=open_folder).pack(side="right")
    def close():
        if str(start["state"])=="disabled":
            cancel.set();status.set("Cancelando antes de fechar…");root.after(150,close)
        else: root.destroy()
    root.protocol("WM_DELETE_WINDOW",close);root.mainloop()

if __name__=="__main__":
    if len(sys.argv)==1: gui()
    else:
        p=argparse.ArgumentParser();p.add_argument("source");p.add_argument("folder");p.add_argument("--screen",choices=["green","blue"],default="green");p.add_argument("--tolerance",type=float,default=.25);p.add_argument("--feather",type=float,default=.08);p.add_argument("--size",type=int,default=400);p.add_argument("--fps",type=int,default=15);p.add_argument("--no-despill",action="store_true")
        a=p.parse_args();print(*convert(a.source,a.folder,a.screen,a.tolerance,a.feather,a.size,a.fps,not a.no_despill,log=print),sep="\n")
