/**
 * Reads a File as a base64 string without the data URL prefix, for the AI
 * functions in @pantry/data, which take base64. Browser only (FileReader), so
 * it stays in the web app.
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      resolve(result.split(',')[1])
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
