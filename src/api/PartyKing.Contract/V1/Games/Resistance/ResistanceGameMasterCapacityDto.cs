using System.Text.Json.Serialization;

namespace PartyKing.Contract.V1.Games.Resistance;

/// <summary>In which capacity a game is run by a game master; serialized by name ("Host", "Admin"), which the UI compares against.</summary>
[JsonConverter(typeof(JsonStringEnumConverter))]
public enum ResistanceGameMasterCapacityDto
{
    Host,
    Admin,
}
