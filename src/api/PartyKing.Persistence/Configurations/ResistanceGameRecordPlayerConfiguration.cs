using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PartyKing.Domain.Entities.Games.Resistance;

namespace PartyKing.Persistence.Configurations;

public class ResistanceGameRecordPlayerConfiguration : IEntityTypeConfiguration<ResistanceGameRecordPlayer>
{
    public void Configure(EntityTypeBuilder<ResistanceGameRecordPlayer> builder)
    {
        builder.HasKey(x => new { x.GameRecordId, x.PlayerId });
        builder.Property(x => x.Name)
            .HasMaxLength(100);
    }
}
