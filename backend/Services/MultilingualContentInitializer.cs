using LulzimTafa.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace LulzimTafa.Api.Services;

public static class MultilingualContentInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await CreateTablesAsync(db);
        await AddCmsColumnsAsync(db);
    }

    private static async Task AddCmsColumnsAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
IF OBJECT_ID(N'[NewsArticles]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('NewsArticles', 'ThumbnailImagePath') IS NULL
        ALTER TABLE [NewsArticles] ADD [ThumbnailImagePath] nvarchar(max) NULL;
    IF COL_LENGTH('NewsArticles', 'SourceUrl') IS NULL
        ALTER TABLE [NewsArticles] ADD [SourceUrl] nvarchar(max) NULL;
    IF COL_LENGTH('NewsArticles', 'VideoType') IS NULL
        ALTER TABLE [NewsArticles] ADD [VideoType] nvarchar(40) NULL;
    IF COL_LENGTH('NewsArticles', 'VideoUrl') IS NULL
        ALTER TABLE [NewsArticles] ADD [VideoUrl] nvarchar(max) NULL;
    IF COL_LENGTH('NewsArticles', 'HiddenFromList') IS NULL
        ALTER TABLE [NewsArticles] ADD [HiddenFromList] bit NOT NULL CONSTRAINT [DF_NewsArticles_HiddenFromList] DEFAULT 0;
END;

IF OBJECT_ID(N'[Awards]', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('Awards', 'Slug') IS NULL
        ALTER TABLE [Awards] ADD [Slug] nvarchar(220) NULL;
    IF COL_LENGTH('Awards', 'Layout') IS NULL
        ALTER TABLE [Awards] ADD [Layout] nvarchar(40) NULL;
END;
""");
    }

    private static async Task CreateTablesAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
IF OBJECT_ID(N'[SiteTranslations]', N'U') IS NULL
BEGIN
    CREATE TABLE [SiteTranslations] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_SiteTranslations] PRIMARY KEY,
        [Key] nvarchar(160) NOT NULL,
        [LanguageCode] nvarchar(8) NOT NULL,
        [Value] nvarchar(max) NOT NULL
    );
    CREATE UNIQUE INDEX [IX_SiteTranslations_Key_LanguageCode] ON [SiteTranslations] ([Key], [LanguageCode]);
END;

IF OBJECT_ID(N'[PageSections]', N'U') IS NULL
BEGIN
    CREATE TABLE [PageSections] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_PageSections] PRIMARY KEY,
        [PageKey] nvarchar(80) NOT NULL,
        [SectionKey] nvarchar(120) NOT NULL,
        [DisplayOrder] int NOT NULL,
        [IsActive] bit NOT NULL
    );
    CREATE UNIQUE INDEX [IX_PageSections_PageKey_SectionKey] ON [PageSections] ([PageKey], [SectionKey]);
END;

IF OBJECT_ID(N'[PageSectionTranslations]', N'U') IS NULL
BEGIN
    CREATE TABLE [PageSectionTranslations] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_PageSectionTranslations] PRIMARY KEY,
        [PageSectionId] int NOT NULL,
        [LanguageCode] nvarchar(8) NOT NULL,
        [Title] nvarchar(220) NULL,
        [Subtitle] nvarchar(220) NULL,
        [Content] nvarchar(max) NULL,
        [ExtraJson] nvarchar(max) NULL,
        CONSTRAINT [FK_PageSectionTranslations_PageSections_PageSectionId] FOREIGN KEY ([PageSectionId]) REFERENCES [PageSections] ([Id]) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX [IX_PageSectionTranslations_PageSectionId_LanguageCode] ON [PageSectionTranslations] ([PageSectionId], [LanguageCode]);
END;
""");

        await CreateTranslationTableAsync(db, "BookTranslations", "BookId", "Books", """
        [Title] nvarchar(180) NULL,
        [Category] nvarchar(80) NULL,
        [Location] nvarchar(120) NULL,
        [Summary] nvarchar(max) NULL,
        [Description] nvarchar(max) NULL
""");
        await CreateTranslationTableAsync(db, "NewsArticleTranslations", "NewsArticleId", "NewsArticles", """
        [Title] nvarchar(220) NULL,
        [Category] nvarchar(80) NULL,
        [Excerpt] nvarchar(max) NULL,
        [Body] nvarchar(max) NULL,
        [GalleryImagesJson] nvarchar(max) NULL,
        [RelatedSourcesJson] nvarchar(max) NULL
""");
        await CreateTranslationTableAsync(db, "AwardTranslations", "AwardId", "Awards", """
        [Title] nvarchar(220) NULL,
        [Description] nvarchar(max) NULL,
        [Location] nvarchar(120) NULL
""");
        await CreateTranslationTableAsync(db, "GalleryImageTranslations", "GalleryImageId", "GalleryImages", """
        [Caption] nvarchar(220) NULL
""");
        await CreateTranslationTableAsync(db, "TestimonialTranslations", "TestimonialId", "Testimonials", """
        [Quote] nvarchar(max) NULL,
        [AuthorName] nvarchar(160) NULL,
        [AuthorTitle] nvarchar(160) NULL
""");

        await db.Database.ExecuteSqlRawAsync("""
IF OBJECT_ID(N'[VideoPoetryItems]', N'U') IS NULL
BEGIN
    CREATE TABLE [VideoPoetryItems] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_VideoPoetryItems] PRIMARY KEY,
        [Slug] nvarchar(220) NULL,
        [Type] nvarchar(40) NULL,
        [Url] nvarchar(max) NULL,
        [Filename] nvarchar(max) NULL,
        [ThumbnailImagePath] nvarchar(max) NULL,
        [PreviewFit] nvarchar(40) NULL,
        [PreviewTime] float NULL,
        [IsFeatured] bit NOT NULL,
        [DisplayOrder] int NOT NULL
    );
END;

IF OBJECT_ID(N'[VideoPoetryItemTranslations]', N'U') IS NULL
BEGIN
    CREATE TABLE [VideoPoetryItemTranslations] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_VideoPoetryItemTranslations] PRIMARY KEY,
        [VideoPoetryItemId] int NOT NULL,
        [LanguageCode] nvarchar(8) NOT NULL,
        [Title] nvarchar(220) NULL,
        [Description] nvarchar(max) NULL,
        CONSTRAINT [FK_VideoPoetryItemTranslations_VideoPoetryItems_VideoPoetryItemId] FOREIGN KEY ([VideoPoetryItemId]) REFERENCES [VideoPoetryItems] ([Id]) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX [IX_VideoPoetryItemTranslations_VideoPoetryItemId_LanguageCode] ON [VideoPoetryItemTranslations] ([VideoPoetryItemId], [LanguageCode]);
END;

IF OBJECT_ID(N'[VideoPoetryItemTranslations]', N'U') IS NOT NULL
    AND COL_LENGTH('VideoPoetryItemTranslations', 'Description') IS NULL
BEGIN
    ALTER TABLE [VideoPoetryItemTranslations] ADD [Description] nvarchar(max) NULL;
END;
""");
    }

    private static Task CreateTranslationTableAsync(AppDbContext db, string table, string parentColumn, string parentTable, string fields)
    {
        var sql = $"""
IF OBJECT_ID(N'[{table}]', N'U') IS NULL
BEGIN
    CREATE TABLE [{table}] (
        [Id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK_{table}] PRIMARY KEY,
        [{parentColumn}] int NOT NULL,
        [LanguageCode] nvarchar(8) NOT NULL,
{fields},
        CONSTRAINT [FK_{table}_{parentTable}_{parentColumn}] FOREIGN KEY ([{parentColumn}]) REFERENCES [{parentTable}] ([Id]) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX [IX_{table}_{parentColumn}_LanguageCode] ON [{table}] ([{parentColumn}], [LanguageCode]);
END;
""";
        return db.Database.ExecuteSqlRawAsync(sql);
    }
}
