"""Libri Chroma Studio — Windows/Linux, Python + FFmpeg + Pillow."""
import argparse, pathlib, shutil, subprocess, threading, tempfile, os, sys
from PIL import Image, ImageDraw


def filters(screen, tolerance, feather, size, fps, spill):
    key = {'green':'0x00FF00','blue':'0x0000FF'}[screen]
    chain = f'fps={fps},scale={size}:{size}:force_original_aspect_ratio=decrease,format=rgba,colorkey={key}:{tolerance}:{feather}'
    if spill: chain += f',despill=type={screen}:mix=0.5:expand=0.05'
    return chain + ',format=bgra'


def ffmpeg_path():
    nearby = pathlib.Path(sys.executable if getattr(sys,'frozen',False) else __file__).resolve().parent
    for path in (nearby/'ffmpeg.exe',nearby/'ffmpeg'):
        if path.is_file(): return str(path)
    exe = shutil.which('ffmpeg')
    if not exe: raise RuntimeError('FFmpeg não encontrado. Coloque ffmpeg.exe na pasta do programa ou no PATH.')
    return exe


def run_ffmpeg(source, vf, output, cancel=None, seconds=None):
    cmd=[ffmpeg_path(),'-hide_banner','-loglevel','error','-filter_threads','1','-i',str(source)]
    if seconds is not None: cmd += ['-t',str(seconds)]
    cmd += ['-vf',vf,'-an','-c:v','libwebp_anim','-lossless','1','-quality','75','-pix_fmt','bgra','-loop','0','-y',str(output)]
    with tempfile.TemporaryFile() as err:
        proc=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,stderr=err,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        while proc.poll() is None:
            if cancel is None: proc.wait()
            elif cancel.wait(.1):
                proc.terminate()
                try: proc.wait(timeout=3)
                except subprocess.TimeoutExpired: proc.kill();proc.wait()
                raise InterruptedError('Processamento cancelado.')
        if proc.returncode:
            err.seek(0);raise RuntimeError(err.read().decode(errors='replace')[-2000:] or 'Falha do FFmpeg.')


def alpha_bounds(path,cancel=None):
    with Image.open(path) as im:
        w,h=im.size; bounds=None
        for i in range(getattr(im,'n_frames',1)):
            if cancel and cancel.is_set(): raise InterruptedError('Processamento cancelado.')
            im.seek(i); box=im.convert('RGBA').getchannel('A').getbbox()
            if box: bounds=box if bounds is None else (min(bounds[0],box[0]),min(bounds[1],box[1]),max(bounds[2],box[2]),max(bounds[3],box[3]))
        if bounds is None: raise ValueError('Todo o personagem foi removido. Reduza a tolerância ou altere a cor.')
        pad=max(4,round(max(w,h)*.025)); a,b,c,d=bounds
        return max(0,a-pad),max(0,b-pad),min(w,c+pad),min(h,d+pad)


def convert(source,folder,screen='green',tolerance=.25,feather=.08,size=400,fps=15,spill=True,cancel=None,log=None,crop=True):
    source=pathlib.Path(source).resolve();folder=pathlib.Path(folder).resolve()
    if not source.is_file(): raise ValueError('Selecione um vídeo válido.')
    if screen not in ('green','blue') or not .01<=tolerance<=1 or not 0<=feather<=1 or not 128<=size<=720 or not 6<=fps<=30: raise ValueError('Parâmetros fora dos limites.')
    folder.mkdir(parents=True,exist_ok=True)
    output=folder/(source.stem+'-transparente.webp');poster=folder/(source.stem+'-poster.png')
    if output.exists() or poster.exists(): raise FileExistsError('Já existem arquivos com este nome. Escolha outra pasta.')
    vf=filters(screen,tolerance,feather,size,fps,spill)
    with tempfile.TemporaryDirectory(dir=folder,prefix='.libri-chroma-') as tmp:
        tmp=pathlib.Path(tmp);anim=tmp/'anim.webp';still=tmp/'poster.png'
        if log: log('Removendo o fundo e codificando a animação…')
        run_ffmpeg(source,vf,anim,cancel)
        if crop:
            if log: log('Calculando o recorte estável de todos os quadros…')
            a,b,c,d=alpha_bounds(anim,cancel)
            with Image.open(anim) as im: original=im.size
            if (c-a,d-b)!=original:
                cropped=tmp/'cropped.webp'
                run_ffmpeg(source,vf+f',crop={c-a}:{d-b}:{a}:{b}:exact=1,format=bgra',cropped,cancel)
                anim=cropped
        if cancel and cancel.is_set(): raise InterruptedError('Processamento cancelado.')
        with Image.open(anim) as im: im.convert('RGBA').save(still)
        published=[]
        try:
            for src,dst in ((anim,output),(still,poster)):
                with dst.open('xb') as f:
                    published.append(dst)
                    with src.open('rb') as inp: shutil.copyfileobj(inp,f)
        except Exception:
            for dst in published: dst.unlink(missing_ok=True)
            raise
    return output,poster


def preview_images(source,screen,tolerance,feather,spill,cancel=None):
    with tempfile.TemporaryDirectory() as tmp:
        original=pathlib.Path(tmp)/'original.webp';cut=pathlib.Path(tmp)/'cut.webp'
        run_ffmpeg(source,'fps=12,scale=220:160:force_original_aspect_ratio=decrease,format=bgra',original,cancel,seconds=3)
        run_ffmpeg(source,filters(screen,tolerance,feather,220,12,spill),cut,cancel,seconds=3)
        def frames(path,checker):
            result=[]
            with Image.open(path) as im:
                for i in range(min(36,getattr(im,'n_frames',1))):
                    im.seek(i);frame=im.convert('RGBA');frame.thumbnail((220,160));bg=Image.new('RGBA',(220,160),'#ececec')
                    if checker:
                        draw=ImageDraw.Draw(bg)
                        for y in range(0,160,12):
                            for x in range(0,220,12):
                                if (x//12+y//12)%2:draw.rectangle((x,y,x+11,y+11),fill='#bdbdbd')
                    bg.alpha_composite(frame,((220-frame.width)//2,(160-frame.height)//2));result.append(bg)
            return result
        return frames(original,False),frames(cut,True)


def gui():
    import tkinter as tk
    from tkinter import ttk,filedialog,messagebox
    from PIL import ImageTk
    root=tk.Tk();root.title('Libri Chroma Studio');root.geometry('710x700');root.minsize(610,650)
    f=ttk.Frame(root,padding=20);f.pack(fill='both',expand=True)
    ttk.Label(f,text='Libri Chroma Studio',font=('Segoe UI',22,'bold')).pack(anchor='w')
    ttk.Label(f,text='Um personagem. Fundo transparente. Pronto para o RSVP.').pack(anchor='w',pady=(0,14))
    source=tk.StringVar();folder=tk.StringVar();screen=tk.StringVar(value='green');tol=tk.DoubleVar(value=.25);feather=tk.DoubleVar(value=.08);size=tk.IntVar(value=400);fps=tk.IntVar(value=15);spill=tk.BooleanVar(value=True);crop=tk.BooleanVar(value=True);status=tk.StringVar(value='Selecione seu vídeo.')
    for label,var,choose in (('Vídeo',source,lambda:filedialog.askopenfilename(filetypes=[('Vídeos','*.mp4 *.mov *.webm'),('Todos','*.*')])),('Pasta de saída',folder,filedialog.askdirectory)):
        ttk.Label(f,text=label).pack(anchor='w');row=ttk.Frame(f);row.pack(fill='x',pady=(3,8));ttk.Entry(row,textvariable=var).pack(side='left',fill='x',expand=True)
        def select(v=var,fn=choose):
            path=fn()
            if path:
                v.set(path)
                if v is source and not folder.get():folder.set(str(pathlib.Path(path).parent))
        ttk.Button(row,text='Escolher',command=select).pack(side='right')
    row=ttk.Frame(f);row.pack(fill='x');ttk.Label(row,text='Cor do fundo:').pack(side='left')
    for txt,val in [('Verde','green'),('Azul','blue')]:ttk.Radiobutton(row,text=txt,variable=screen,value=val).pack(side='left')
    for label,var,lo,hi in [('Tolerância',tol,.01,.7),('Suavização',feather,0,.5)]:
        row=ttk.Frame(f);row.pack(fill='x',pady=3);ttk.Label(row,text=label,width=14).pack(side='left');display=tk.StringVar(value=f'{var.get():.2f}');ttk.Scale(row,from_=lo,to=hi,variable=var,command=lambda v,d=display:d.set(f'{float(v):.2f}')).pack(side='left',fill='x',expand=True);ttk.Label(row,textvariable=display,width=5).pack(side='right')
    row=ttk.Frame(f);row.pack(fill='x',pady=6);ttk.Label(row,text='Tamanho máximo (px)').pack(side='left');ttk.Spinbox(row,from_=128,to=720,textvariable=size,width=5).pack(side='left');ttk.Label(row,text='FPS').pack(side='left',padx=8);ttk.Spinbox(row,from_=6,to=30,textvariable=fps,width=5).pack(side='left')
    ttk.Checkbutton(f,text='Reduzir reflexos da cor de fundo',variable=spill).pack(anchor='w');ttk.Checkbutton(f,text='Recorte automático estável',variable=crop).pack(anchor='w')
    row=ttk.Frame(f);row.pack(fill='x',pady=8);left=ttk.Label(row,text='Original',anchor='center');right=ttk.Label(row,text='Transparente',anchor='center');left.pack(side='left',expand=True);right.pack(side='left',expand=True)
    progress=ttk.Progressbar(f,mode='indeterminate');progress.pack(fill='x',pady=6);ttk.Label(f,textvariable=status,wraplength=620).pack(anchor='w')
    cancel=threading.Event();busy=False;animation=None;generation=0
    def stop_animation():
        nonlocal animation
        if animation is not None:root.after_cancel(animation);animation=None
    def display_preview(frames):
        nonlocal animation
        stop_animation();images=[[ImageTk.PhotoImage(img) for img in seq] for seq in frames];i=0
        def tick():
            nonlocal i,animation
            left.image=images[0][i%len(images[0])];right.image=images[1][i%len(images[1])];left.configure(image=left.image,compound='top');right.configure(image=right.image,compound='top');i+=1;animation=root.after(83,tick)
        tick()
    def finish(ok,message,frames=None):
        nonlocal busy
        busy=False;progress.stop();start.configure(state='normal');preview.configure(state='normal');stop.configure(state='disabled');status.set(message)
        if frames:display_preview(frames)
        elif ok:messagebox.showinfo('Concluído',message)
    def launch(is_preview):
        nonlocal busy
        if busy:return
        try:
            if not source.get() or (not is_preview and not folder.get()):raise ValueError('Selecione o vídeo e a pasta de saída.')
            args=(source.get(),screen.get(),tol.get(),feather.get(),spill.get());out_args=(source.get(),folder.get(),screen.get(),tol.get(),feather.get(),size.get(),fps.get(),spill.get());do_crop=crop.get()
        except Exception as exc:status.set(str(exc));return
        busy=True;cancel.clear();start.configure(state='disabled');preview.configure(state='disabled');stop.configure(state='normal');progress.start(12);status.set('Preparando…')
        def work():
            try:
                if is_preview:
                    frames=preview_images(*args,cancel=cancel);root.after(0,finish,True,'Prévia em loop dos primeiros três segundos.',frames)
                else:
                    out,poster=convert(*out_args,cancel=cancel,log=lambda s:root.after(0,status.set,s),crop=do_crop);warn=' Atenção: acima de 10 MB; reduza tamanho/FPS.' if out.stat().st_size>10*1024*1024 else '';root.after(0,finish,True,f'{out.name} ({out.stat().st_size/1024:.0f} KB) + {poster.name}.{warn}')
            except Exception as exc:root.after(0,finish,False,str(exc))
        threading.Thread(target=work,daemon=True).start()
    row=ttk.Frame(f);row.pack(fill='x',pady=10);preview=ttk.Button(row,text='Prévia animada',command=lambda:launch(True));preview.pack(side='left');start=ttk.Button(row,text='Remover fundo',command=lambda:launch(False));start.pack(side='left',padx=8);stop=ttk.Button(row,text='Cancelar',command=cancel.set,state='disabled');stop.pack(side='left')
    def open_folder():
        if folder.get() and pathlib.Path(folder.get()).is_dir():
            if os.name=='nt':os.startfile(folder.get())
            else:subprocess.Popen(['xdg-open',folder.get()])
    ttk.Button(row,text='Abrir pasta',command=open_folder).pack(side='right')
    def close():
        if busy:cancel.set();status.set('Cancelando…');root.after(150,close)
        else:stop_animation();root.destroy()
    root.protocol('WM_DELETE_WINDOW',close);root.mainloop()


if __name__=='__main__':
    if len(sys.argv)==1:gui()
    else:
        p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('folder');p.add_argument('--screen',choices=['green','blue'],default='green');p.add_argument('--tolerance',type=float,default=.25);p.add_argument('--feather',type=float,default=.08);p.add_argument('--size',type=int,default=400);p.add_argument('--fps',type=int,default=15);p.add_argument('--no-despill',action='store_true');p.add_argument('--no-crop',action='store_true');a=p.parse_args();print(*convert(a.source,a.folder,a.screen,a.tolerance,a.feather,a.size,a.fps,not a.no_despill,log=print,crop=not a.no_crop),sep='\n')
