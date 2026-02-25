package com.lova.messenger.data.local

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class MediaDownloader @Inject constructor(
    @ApplicationContext private val context: Context,
    private val client: OkHttpClient
) {

    suspend fun downloadMedia(url: String, fileName: String, mimeType: String): Result<Uri> {
        return withContext(Dispatchers.IO) {
            try {
                // Determine collection based on mime type
                val volume = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    if (mimeType.startsWith("video")) {
                        MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    } else {
                        MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    }
                } else {
                    if (mimeType.startsWith("video")) {
                        MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    } else {
                        MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    }
                }

                // Prepare Content Values
                val contentValues = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val relativePath = if (mimeType.startsWith("video")) {
                            Environment.DIRECTORY_MOVIES + "/LOVA"
                        } else {
                            Environment.DIRECTORY_PICTURES + "/LOVA"
                        }
                        put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    }
                }

                // Insert into MediaStore
                val uri = context.contentResolver.insert(volume, contentValues)
                    ?: return@withContext Result.failure(Exception("Failed to create MediaStore entry"))

                // Download and write
                val request = Request.Builder().url(url).build()
                val response = client.newCall(request).execute()

                if (!response.isSuccessful || response.body == null) {
                    context.contentResolver.delete(uri, null, null)
                    return@withContext Result.failure(Exception("Failed to download file"))
                }

                response.body?.byteStream()?.use { inputStream ->
                    context.contentResolver.openOutputStream(uri)?.use { outputStream ->
                        inputStream.copyTo(outputStream)
                    }
                }

                // Mark as finished (not pending)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    contentValues.clear()
                    contentValues.put(MediaStore.MediaColumns.IS_PENDING, 0)
                    context.contentResolver.update(uri, contentValues, null, null)
                }

                Log.d("MediaDownloader", "Downloaded media to: $uri")
                Result.success(uri)
            } catch (e: Exception) {
                Log.e("MediaDownloader", "Error downloading media", e)
                Result.failure(e)
            }
        }
    }
}
