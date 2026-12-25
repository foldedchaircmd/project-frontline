import { MapLayerPass } from "../../src/client/render/gl/passes/MapLayerPass";
import { describe, expect, it, vi } from "vitest";

interface TestableMapLayerPass {
  imageWidth: number;
  imageHeight: number;
  layerTex: WebGLTexture;
  gl: WebGL2RenderingContext;
  updateImage(image: ImageBitmap): boolean;
}

function makePass(): {
  pass: TestableMapLayerPass;
  gl: WebGL2RenderingContext;
  texture: WebGLTexture;
} {
  const texture = {} as WebGLTexture;
  const gl = {
    TEXTURE_2D: 0x0de1,
    UNPACK_ALIGNMENT: 0x0cf5,
    RGBA: 0x1908,
    UNSIGNED_BYTE: 0x1401,
    bindTexture: vi.fn(),
    pixelStorei: vi.fn(),
    texSubImage2D: vi.fn(),
    generateMipmap: vi.fn(),
  } as unknown as WebGL2RenderingContext;
  const pass = Object.create(MapLayerPass.prototype) as TestableMapLayerPass;
  pass.imageWidth = 4;
  pass.imageHeight = 3;
  pass.layerTex = texture;
  pass.gl = gl;
  return { pass, gl, texture };
}

describe("Frontline map-layer texture updates", () => {
  it("uploads same-size frames without replacing the GPU texture", () => {
    const { pass, gl, texture } = makePass();
    const image = { width: 4, height: 3 } as ImageBitmap;

    expect(pass.updateImage(image)).toBe(true);
    expect(gl.bindTexture).toHaveBeenCalledWith(gl.TEXTURE_2D, texture);
    expect(gl.pixelStorei).toHaveBeenCalledWith(gl.UNPACK_ALIGNMENT, 1);
    expect(gl.texSubImage2D).toHaveBeenCalledWith(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      image,
    );
    expect(gl.generateMipmap).toHaveBeenCalledWith(gl.TEXTURE_2D);
  });

  it("requests a pass rebuild when the bitmap dimensions change", () => {
    const { pass, gl } = makePass();
    const resizedImage = { width: 8, height: 3 } as ImageBitmap;

    expect(pass.updateImage(resizedImage)).toBe(false);
    expect(gl.bindTexture).not.toHaveBeenCalled();
    expect(gl.texSubImage2D).not.toHaveBeenCalled();
    expect(gl.generateMipmap).not.toHaveBeenCalled();
  });
});
