package com.lova.messenger.data.remote

import com.lova.messenger.data.remote.dto.*
import okhttp3.MultipartBody
import retrofit2.Response
import retrofit2.http.*

interface ApiService {

    // ===== Auth =====
    
    @POST("api/mobile/auth/login")
    suspend fun login(@Body request: LoginRequest): Response<LoginResponse>
    
    @POST("api/mobile/auth/register")
    suspend fun register(@Body request: RegisterRequest): Response<RegisterResponse>
    
    @POST("api/mobile/auth/logout")
    suspend fun logout(): Response<Unit>
    
    @GET("api/mobile/auth/me")
    suspend fun getCurrentUser(): Response<LoginResponse>
    
    // ===== Contacts =====
    
    @GET("api/mobile/contacts")
    suspend fun getContacts(): Response<ContactsResponse>
    
    @GET("api/mobile/contacts/{id}")
    suspend fun getContact(@Path("id") contactId: String): Response<ContactDto>

    @GET("api/mobile/users/search")
    suspend fun searchUsers(@Query("q") query: String): Response<List<ContactDto>>
    
    // ===== Messages =====
    
    @GET("api/mobile/chat/{chatId}/messages")
    suspend fun getMessages(
        @Path("chatId") chatId: String,
        @Query("limit") limit: Int = 50,
        @Query("before") before: String? = null
    ): Response<MessagesResponse>
    
    @POST("api/mobile/messages")
    suspend fun sendMessage(@Body request: SendMessageRequest): Response<MessageDto>
    
    @DELETE("api/mobile/messages/{id}")
    suspend fun deleteMessage(@Path("id") messageId: String): Response<Unit>
    
    @POST("api/mobile/messages/{id}/star")
    suspend fun starMessage(@Path("id") messageId: String): Response<Unit>
    
    @DELETE("api/mobile/messages/{id}/star")
    suspend fun unstarMessage(@Path("id") messageId: String): Response<Unit>
    
    @POST("api/mobile/messages/{id}/reaction")
    suspend fun addReaction(
        @Path("id") messageId: String,
        @Body emoji: Map<String, String>
    ): Response<Unit>

    @POST("api/mobile/messages/receipts")
    suspend fun sendReceipts(@Body receipts: Map<String, Any>): Response<Unit> // Placeholder for tickets
    
    // ===== Profile =====
    
    @PUT("api/mobile/profile")
    suspend fun updateProfile(@Body request: UpdateProfileRequest): Response<UpdateProfileResponse>
    
    @Multipart
    @POST("api/mobile/upload/avatar")
    suspend fun uploadAvatar(@Part file: MultipartBody.Part): Response<Map<String, String>>
    
    // ===== Media Upload =====
    
    @Multipart
    @POST("api/mobile/upload/media")
    suspend fun uploadMedia(@Part file: MultipartBody.Part): Response<Map<String, String>>

    @Multipart
    @POST("api/mobile/upload/image")
    suspend fun uploadFile(@Part file: MultipartBody.Part): Response<UploadResponse>

    // ===== Calls =====
    @POST("api/mobile/calls/log")
    suspend fun logCall(@Body callLog: Map<String, Any>): Response<Unit> // Placeholder
}
