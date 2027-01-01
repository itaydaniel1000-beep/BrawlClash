# הפריים של "אבא בוריס רוצה מכות 2"
כל הדמויות נבנות בקוד (Python + Blender). הרקע: צילום 360° אמיתי מ-Poly Haven (CC0).

    pip install bpy==5.2.6 numpy scipy scikit-image pillow     # Python 3.13
    mkdir hdri
    curl -o hdri/s_1k.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/urban_street_04_1k.hdr
    curl -o hdri/s_8k.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/8k/urban_street_04_8k.hdr
    python main.py titan 1 48 && python main.py mid 1 48 && python main.py hero 1 64
    python comp.py 1 final.png

המספר הראשון הוא קנה מידה (0.4 לתצוגה מהירה), השני הוא מספר הדגימות.
