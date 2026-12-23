from office_start import office
from tkinter import messagebox

try:
    office()
except (RuntimeError, OSError) as exc:
    messagebox.showerror('ИИ-офис', str(exc))
