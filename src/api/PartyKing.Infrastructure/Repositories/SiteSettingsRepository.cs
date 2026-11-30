using Microsoft.EntityFrameworkCore;
using PartyKing.Domain.Entities.Site;
using PartyKing.Domain.Repositories;
using PartyKing.Persistence.Database;

namespace PartyKing.Infrastructure.Repositories;

internal class SiteSettingsRepository : ISiteSettingsRepository
{
    // The second attempt finds the row the racing save inserted; the row is never deleted, so a third is never needed
    private const int MaxAttempts = 2;

    private readonly IDbContextFactory<ReaderDbContext> _readerFactory;
    private readonly IDbContextFactory<WriterDbContext> _writerFactory;

    public SiteSettingsRepository(
        IDbContextFactory<ReaderDbContext> readerFactory,
        IDbContextFactory<WriterDbContext> writerFactory)
    {
        _readerFactory = readerFactory;
        _writerFactory = writerFactory;
    }

    public async Task<SiteSettings> GetAsync(CancellationToken cancellationToken)
    {
        await using var dbContext = await _readerFactory.CreateDbContextAsync(cancellationToken);

        return await dbContext.SiteSettings
                   .AsNoTracking()
                   .FirstOrDefaultAsync(x => x.Id == SiteSettings.SingletonId, cancellationToken)
               ?? SiteSettings.Defaults();
    }

    public async Task<SiteSettingsFailure> ChangePlotWindowTimeoutAsync(
        int seconds, CancellationToken cancellationToken)
    {
        for (var attempt = 1; ; attempt++)
        {
            await using var dbContext = await _writerFactory.CreateDbContextAsync(cancellationToken);

            var settings = await dbContext.SiteSettings
                .FirstOrDefaultAsync(x => x.Id == SiteSettings.SingletonId, cancellationToken);
            var isNew = settings is null;
            settings ??= SiteSettings.Defaults();

            var failure = settings.ChangePlotWindowTimeout(seconds);
            if (failure != SiteSettingsFailure.None)
            {
                return failure;
            }

            if (isNew)
            {
                dbContext.SiteSettings.Add(settings);
            }

            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (isNew && ex.IsUniqueViolation() && attempt < MaxAttempts)
            {
                // Another save inserted the row between the read and ours: start again on top of it
                continue;
            }

            return SiteSettingsFailure.None;
        }
    }
}
