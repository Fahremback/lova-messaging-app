package com.lova.messenger.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import com.lova.messenger.data.local.dao.ChatDao
import com.lova.messenger.data.local.entity.ContactEntity
import com.lova.messenger.data.local.entity.MessageEntity

@Database(entities = [ContactEntity::class, MessageEntity::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun chatDao(): ChatDao
}
