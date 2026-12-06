import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { dhash, handle } from "./index";

const TOKEN = "secreto";
const photo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#c33" } })
    .jpeg()
    .toBuffer();

const resize = (body: Buffer | string, w: string | number = 400, token = TOKEN) =>
  handle(
    new Request(`http://resizer.local/resize?w=${w}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    }),
    TOKEN,
  );

describe("resizer", () => {
  test("health sin token; sin token o con otro → 403", async () => {
    expect((await handle(new Request("http://resizer.local/health"), TOKEN)).status).toBe(200);
    expect((await resize(await photo(10, 10), 400, "otro")).status).toBe(403);
  });

  test("achica a WebP del ancho pedido, sin agrandar las chicas", async () => {
    const big = await resize(await photo(1200, 900), 400);
    expect(big.headers.get("content-type")).toBe("image/webp");
    expect(await sharp(await big.arrayBuffer()).metadata()).toMatchObject({ format: "webp", width: 400, height: 300 });

    const small = await resize(await photo(300, 300), 800);
    expect((await sharp(await small.arrayBuffer()).metadata()).width).toBe(300);
  });

  test("ancho fuera de la lista → 400; lo que no es foto → 422", async () => {
    expect((await resize(await photo(10, 10), 123)).status).toBe(400);
    expect((await resize("<html>no</html>")).status).toBe(422);
  });

  test("x-dhash: la misma foto recodificada queda cerca y una distinta lejos", async () => {
    const gradient = (width: number, height: number, flip = false) => {
      const raw = Buffer.alloc(width * height * 3);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const v = Math.round((255 * (flip ? y : x)) / width) ^ ((x >> 5) * 40);
          raw.fill(v & 255, (y * width + x) * 3, (y * width + x) * 3 + 3);
        }
      return sharp(raw, { raw: { width, height, channels: 3 } });
    };
    const original = await gradient(600, 600).jpeg().toBuffer();
    const header = (await resize(original)).headers.get("x-dhash") ?? "";
    expect(header).toMatch(/^[0-9a-f]{16}$/);

    const distance = (a: string, b: string) =>
      [...(BigInt(`0x${a}`) ^ BigInt(`0x${b}`)).toString(2)].filter((c) => c === "1").length;
    const recoded = await dhash(await sharp(original).resize(250).png().toBuffer());
    const other = await dhash(await gradient(600, 600, true).jpeg().toBuffer());
    expect(distance(header, recoded)).toBeLessThanOrEqual(6);
    expect(distance(header, other)).toBeGreaterThan(20);
  });
});
