import { v2 as cloudinary } from 'cloudinary'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
})

export interface UploadResult {
  url: string
  publicId: string
  width: number
  height: number
}

/**
 * Upload an image to Cloudinary. Accepts a Buffer (e.g. from gpt-image-1),
 * a base64 string, a data URI, or a remote http(s) URL.
 */
export async function uploadImage(
  data: Buffer | string,
  options: { folder?: string; publicId?: string } = {}
): Promise<UploadResult> {
  const file = Buffer.isBuffer(data)
    ? `data:image/png;base64,${data.toString('base64')}`
    : data.startsWith('data:') || data.startsWith('http')
      ? data
      : `data:image/png;base64,${data}`

  const res = await cloudinary.uploader.upload(file, {
    folder: options.folder ?? 'laworld-blog',
    public_id: options.publicId,
    overwrite: true,
    resource_type: 'image',
  })

  return {
    url: res.secure_url,
    publicId: res.public_id,
    width: res.width,
    height: res.height,
  }
}

export { cloudinary }
