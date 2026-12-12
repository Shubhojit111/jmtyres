import fitz
from PIL import Image
import io
import os
import re
import json
from datetime import datetime

# Paths for uploads
SERVER_UPLOADS = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "uploads", "products"))
CLIENT_UPLOADS = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "client", "public", "uploads", "products"))

os.makedirs(SERVER_UPLOADS, exist_ok=True)
os.makedirs(CLIENT_UPLOADS, exist_ok=True)

# 81 items transcribed directly from Zetta catalogue (P2 to P82)
ITEMS = [
    (2, "SOS-100", '14"x5.5"', "Black Machined", "4x100", 64),
    (3, "SOS-100", '14"x5.5"', "Silver Machined", "4x100", 8),
    (4, "SOS-100", '15"x6"', "Hyper Black", "4x100", 104),
    (5, "SOS-100", '15"x6"', "Satin Black", "4x100", 84),
    (6, "SOS-100", '14"x5.5"', "Matt Bronze", "4x100", 56),
    (7, "S-400", '14"x5.5"', "Black Machined", "4x100", 104),
    (8, "S-400", '14"x5.5"', "Silver Machined", "4x100", 108),
    (9, "S-400", '14"x5.5"', "Hyper Black", "4x100", 4),
    (10, "SOS-100", '15"x6"', "Hyper Black", "4x100", 28),
    (11, "SOS-100", '15"x6"', "Satin Black", "5x114.3", 60),
    (12, "SOS-100", '15"x6"', "Candy Black Machined", "5x114.3", 32),
    (13, "SOS-100", '15"x6"', "Satin Black", "5x114.3", 75),
    (14, "SXY-69", '15"x6.5"', "Black Machined", "5x114.3", 96),
    (15, "SXY-69", '15"x6.5"', "Black Machined", "100/108", 300),
    (16, "SXY-69", '15"x6.5"', "Silver Machined", "100/108", 60),
    (17, "SXY-69", '15"x6.5"', "Hyper Black", "4x100x108", 12),
    (18, "B-747", '15"x6.5"', "Black Machined", "4x100", 92),
    (19, "B-747", '15"x6.5"', "Silver Machined", "4x100", 85),
    (20, "B-747", '15"x6.5"', "Hyper Black", "4x100", 65),
    (21, "B-747", '15"x6.5"', "Matt Bronze", "4x100", 40),
    (22, "B-747", '15"x6.5"', "Black Machined", "5x114.3", 54),
    (23, "B-747", '15"x6.5"', "Silver Machined", "5x114.3", 58),
    (24, "B-747", '15"x6.5"', "Hyper Black", "5x114.3", 58),
    (25, "SOS-100", '16"x6.5"', "Black Machined", "4x100", 0),
    (26, "SOS-100", '16"x6.5"', "Candy Black Machined", "4x100", 20),
    (27, "SOS-100", '16"x6.5"', "Hyper Black", "4x100", 12),
    (28, "SOS-100", '15"x6"', "Satin Black Undercut Red", "5x114.3", 36),
    (29, "SOS-100", '16"x6.5"', "Matt Bronze", "4x100", 32),
    (30, "SOS-100", '17"x7"', "Hyper Black", "5x114.3", 28),
    (31, "SOS-100", '16"x6.5"', "Candy Black Machined", "5x114.3", 85),
    (32, "SOS-100", '16"x6.5"', "Matt Bronze", "4x100", 10),
    (33, "SK-71", '16"x6.5"', "Black Machined", "5x114.3", 92),
    (34, "SK-71", '16"x6.5"', "Candy Black Machined", "5x114.3", 8),
    (35, "SK-71", '16"x6.5"', "Black Machined", "100/108", 0),
    (36, "CA-911", '16"x6.5"', "Black Machined", "4x100", 56),
    (37, "CA-911", '16"x6.5"', "Candy Black Machined", "4x100", 44),
    (38, "CA-911", '16"x6.5"', "Black Machined", "5x100", 8),
    (39, "DVL-666", '16"x6.5"', "Black Machined", "5x114.3", 40),
    (40, "DVL-666", '16"x6.5"', "Black Machined", "100/108", 0),
    (41, "K-9", '16"x6.5"', "Black Machined", "4x100", 76),
    (42, "K-9", '16"x6.5"', "Silver Machined", "4x100", 40),
    (43, "K-9", '16"x6.5"', "Candy Black Machined", "4x100", 32),
    (44, "K-9", '16"x6.5"', "Silver Machined", "5x114.3", 72),
    (45, "NH-1", '16"x6.5"', "Black Machined", "4x100", 60),
    (46, "NH-1", '16"x6.5"', "Silver Machined", "4x100", 64),
    (47, "NH-1", '16"x6.5"', "Candy Black Machined", "4x100", 12),
    (48, "NH-1", '16"x6.5"', "Satin Black", "4x100", 24),
    (49, "NH-1", '16"x6.5"', "Black Machined", "5x114.3", 0),
    (50, "NH-1", '16"x6.5"', "Silver Machined", "5x114.3", 52),
    (51, "ZX-77", '16"x6.5"', "Black Machined", "4x100", 24),
    (52, "ZX-77", '16"x6.5"', "Silver Machined", "4x100", 48),
    (53, "ZX-77", '16"x6.5"', "Hyper Black", "4x100", 4),
    (54, "ZX-77", '16"x6.5"', "Candy Black Machined", "4x100", 4),
    (55, "ZX-77", '16"x6.5"', "Matt Bronze", "4x100", 24),
    (56, "ZX-77", '16"x6.5"', "Black Machined", "5x114.3", 80),
    (57, "ZX-77", '16"x6.5"', "Silver Machined", "5x114.3", 16),
    (58, "ZX-77", '16"x6.5"', "Hyper Black", "5x114.3", 16),
    (59, "ZX-77", '16"x6.5"', "Matt Bronze", "5x114.3", 24),
    (60, "ZX-77", '16"x6.5"', "Candy Black Machined", "5x114.3", 0),
    (61, "SOS-100", '17"x7"', "Black Machined", "4x100", 40),
    (62, "SOS-100", '17"x7"', "Candy Black Machined", "4x100", 90),
    (63, "SOS-100", '17"x7"', "Satin Black", "4x100", 0),
    (64, "SOS-100", '17"x7"', "Hyper Black", "4x100", 4),
    (65, "SOS-100", '17"x7"', "Satin Black", "4x100", 40),
    (66, "SOS-100", '17"x7"', "Matt Bronze", "4x100", 20),
    (67, "SOS-100", '17"x7"', "Hyper Black", "5x114.3", 16),
    (68, "SOS-100", '17"x7"', "Candy Black Machined", "5x114.3", 0),
    (69, "SOS-100", '17"x7"', "Satin Black", "5x114.3", 8),
    (70, "SOS-100", '17"x7"', "Matt Bronze", "5x114.3", 24),
    (71, "SXY-69", '17"x7.5"', "Black Machined", "4x100", 12),
    (72, "SXY-69", '17"x7.5"', "Silver Machined", "5x114.3", 44),
    (73, "MS-007", '17"x7"', "Black Machined", "5x139", 52),
    (74, "MS-007", '17"x7"', "Black Machined", "4x100", 48),
    (75, "MS-007", '17"x7"', "Black Machined", "5x114.3", 120),
    (76, "MS-007", '17"x7"', "Hyper Black", "5x114.3", 32),
    (77, "MS-007", '17"x7"', "Black Machined", "4x100", 16),
    (78, "MS-007", '17"x7"', "Black Machined", "5x100", 18),
    (79, "R.A.W.-5", '17"x7.5"', "Black Machined", "4x100", 45),
    (80, "R.A.W.-5", '17"x7.5"', "Silver Machined", "4x100", 50),
    (81, "R.A.W.-5", '17"x7.5"', "Black Milling", "4x100", 20),
    (82, "R.A.W.-5", '17"x7.5"', "Silver Machined", "5x114.3", 0),
]

def parse_size_specs(size_str):
    m = re.search(r'(\d{2})["\']?\s*[xX]\s*([\d.]+)', size_str)
    if m:
        diam = int(m.group(1))
        rim_width = float(m.group(2))
    else:
        diam = 15
        rim_width = 6.0
    if diam == 14:
        return diam, rim_width, 175, 65, 550000
    elif diam == 15:
        return diam, rim_width, 185, 60, 650000
    elif diam == 16:
        return diam, rim_width, 205, 55, 780000
    else:
        return diam, rim_width, 215, 50, 920000

def get_compatibility(pcd, model_name):
    pcd_clean = pcd.lower().replace(" ", "")
    comps = []
    if "4x100" in pcd_clean or "100/108" in pcd_clean:
        comps.extend([
            {"vehicleType": "Car / SUV", "make": "Maruti Suzuki", "model": "Swift", "variant": "VXI / ZXI", "yearFrom": 2012, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Maruti Suzuki", "model": "Baleno", "variant": "Delta / Zeta / Alpha", "yearFrom": 2015, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Hyundai", "model": "i20", "variant": "Sportz / Asta", "yearFrom": 2014, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Honda", "model": "City", "variant": "V / VX / ZX", "yearFrom": 2014, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Tata", "model": "Altroz", "variant": "XT / XZ", "yearFrom": 2020, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Tata", "model": "Punch", "variant": "Adventure / Creative", "yearFrom": 2021, "yearTo": 2026},
        ])
    if "5x114" in pcd_clean:
        comps.extend([
            {"vehicleType": "Car / SUV", "make": "Hyundai", "model": "Creta", "variant": "SX / SX(O)", "yearFrom": 2015, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Kia", "model": "Seltos", "variant": "HTX / GTX", "yearFrom": 2019, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Maruti Suzuki", "model": "Grand Vitara", "variant": "Zeta / Alpha", "yearFrom": 2022, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Toyota", "model": "Urban Cruiser Hyryder", "variant": "G / V", "yearFrom": 2022, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Mahindra", "model": "XUV700", "variant": "AX5 / AX7", "yearFrom": 2021, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Mahindra", "model": "Scorpio-N", "variant": "Z6 / Z8", "yearFrom": 2022, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Tata", "model": "Harrier", "variant": "XZ / XZ+", "yearFrom": 2019, "yearTo": 2026},
        ])
    if "5x100" in pcd_clean:
        comps.extend([
            {"vehicleType": "Car / SUV", "make": "Volkswagen", "model": "Polo", "variant": "Highline / GT", "yearFrom": 2010, "yearTo": 2023},
            {"vehicleType": "Car / SUV", "make": "Volkswagen", "model": "Taigun", "variant": "Topline / GT", "yearFrom": 2021, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Skoda", "model": "Kushaq", "variant": "Ambition / Style", "yearFrom": 2021, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Skoda", "model": "Slavia", "variant": "Style", "yearFrom": 2022, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Volkswagen", "model": "Virtus", "variant": "Topline / GT", "yearFrom": 2022, "yearTo": 2026},
        ])
    if "5x139" in pcd_clean:
        comps.extend([
            {"vehicleType": "Car / SUV", "make": "Mahindra", "model": "Thar", "variant": "LX / AX(O)", "yearFrom": 2020, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Suzuki", "model": "Jimny", "variant": "Zeta / Alpha", "yearFrom": 2023, "yearTo": 2026},
            {"vehicleType": "Car / SUV", "make": "Maruti Suzuki", "model": "Gypsy", "variant": "King", "yearFrom": 1995, "yearTo": 2019},
            {"vehicleType": "Car / SUV", "make": "Force", "model": "Gurkha", "variant": "4x4", "yearFrom": 2021, "yearTo": 2026},
        ])
    return comps

def run():
    doc = fitz.open("Zetta_Stock Update_Nov_18.pdf")
    print(f"Loaded PDF: {len(doc)} pages")
    
    products_list = []

    for item in ITEMS:
        p_num, model, size_str, finish, pcd, stock = item
        diam, rim_width, t_width, t_aspect, price = parse_size_specs(size_str)
        
        clean_model = re.sub(r'[^A-Z0-9]', '', model.upper())
        clean_finish = "".join([w[0] for w in finish.split()]).upper()
        clean_pcd = re.sub(r'[^A-Z0-9]', '', pcd.upper())
        sku = f"ZETTA-{clean_model}-{diam}{int(rim_width*10)}-{clean_finish}-{clean_pcd}-P{p_num}"
        name = f"Zetta Alloys {model} {size_str} ({finish}) {pcd}"
        slug = f"zetta-{clean_model.lower()}-{diam}x{str(rim_width).replace('.', '-')}-{clean_finish.lower()}-{clean_pcd.lower()}-p{p_num}"

        page = doc[p_num - 1]
        imgs = page.get_image_info(xrefs=True)
        large_imgs = [img for img in imgs if img.get("bbox", [0, 0, 0, 0])[2] > 200]
        if large_imgs:
            xref = large_imgs[0]["xref"]
            base = doc.extract_image(xref)
            img_bytes = base["image"]
            ext = base["ext"]
            filename = f"zetta-{clean_model.lower()}-{diam}-{clean_finish.lower()}-p{p_num}.{ext}"
            
            s_path = os.path.join(SERVER_UPLOADS, filename)
            c_path = os.path.join(CLIENT_UPLOADS, filename)
            with open(s_path, "wb") as f:
                f.write(img_bytes)
            with open(c_path, "wb") as f:
                f.write(img_bytes)
            
            img_url = f"/uploads/products/{filename}"
        else:
            img_url = "/demo/tyre-car.svg"

        size_display = f"{t_width}/{t_aspect} R{diam}"
        description = (
            f"Genuine Zetta Alloys {model} finished in {finish}. "
            f"Specifications: Diameter {diam} inches, Width {rim_width}J, PCD {pcd}. "
            f"Precision engineered alloy wheel designed for enhanced vehicle aesthetics, cooling and steering feedback. "
            f"Available at J.M. Tyre Services Mulund West with fitment, wheel balancing, and valve installation."
        )

        product_doc = {
            "name": name,
            "sku": sku,
            "slug": slug,
            "brand": "Zetta Alloys",
            "category": "Alloy Wheels",
            "description": description,
            "pricePaise": price,
            "stockQty": stock,
            "images": [
                {"url": img_url, "alt": f"{name} alloy wheel"}
            ],
            "tyre": {
                "width": t_width,
                "aspectRatio": t_aspect,
                "rimDiameter": diam,
                "loadIndex": "88",
                "speedRating": "H",
                "type": "Alloy Wheel",
                "size": size_display
            },
            "compatibility": get_compatibility(pcd, model),
            "active": True,
            "isDemo": False,
            "featured": p_num in [2, 4, 7, 14, 18, 22, 33, 41, 51, 73, 79],
            "lowStockAlerted": stock < 5 and stock > 0,
            "lowStockCycle": 0,
        }
        products_list.append(product_doc)

    out_json = os.path.join(os.path.dirname(__file__), "zetta-products.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(products_list, f, indent=2)

    print(f"Extracted all images and wrote {len(products_list)} products to {out_json}")

if __name__ == "__main__":
    run()
