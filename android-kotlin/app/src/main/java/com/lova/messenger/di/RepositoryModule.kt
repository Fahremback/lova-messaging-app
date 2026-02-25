package com.lova.messenger.di

import com.lova.messenger.data.repository.AuthRepository
import com.lova.messenger.data.repository.CallRepository
import com.lova.messenger.data.repository.ChatRepository
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent

/**
 * This module provides repository dependencies.
 * Repositories are provided as singletons via @Singleton annotation in their classes.
 */
@Module
@InstallIn(SingletonComponent::class)
object RepositoryModule {
    // Repositories are already annotated with @Singleton and @Inject constructor
    // Hilt will automatically provide them without explicit @Provides methods
}
