using KPickleball.Domain.Common;
using System.Linq.Expressions;

namespace KPickleball.Application.Interfaces;

public interface IRepository<T> where T : BaseEntity
{
    Task<T?> GetByIdAsync(int id);
    Task<IEnumerable<T>> GetAllAsync();
    Task<IEnumerable<T>> FindAsync(Expression<Func<T, bool>> predicate);
    Task<T> AddAsync(T entity);
    Task UpdateAsync(T entity);
    Task DeleteAsync(T entity);
    Task<int> SaveChangesAsync();
}

public interface IUserRepository : IRepository<Domain.Entities.User>
{
    Task<Domain.Entities.User?> GetByEmailAsync(string email);
    Task<Domain.Entities.User?> GetByGoogleIdAsync(string googleId);
    Task<bool> EmailExistsAsync(string email);
    Task<bool> NicknameExistsAsync(string nickname);
}

public interface IPostRepository : IRepository<Domain.Entities.Post>
{
    Task<(List<Domain.Entities.Post> Posts, int Total)> GetPagedAsync(
        Domain.Enums.BoardCategory? category, int page, int pageSize);
    Task<Domain.Entities.Post?> GetWithDetailsAsync(int id);
}

public interface IVideoRepository : IRepository<Domain.Entities.Video>
{
    /// <param name="sort">custom(기본, 운영진 지정 순서) | latest | oldest | views</param>
    Task<(List<Domain.Entities.Video> Videos, int Total)> GetPagedAsync(
        Domain.Enums.VideoCategory? category, int page, int pageSize, string? sort = null);

    Task<int> GetMaxSortOrderAsync();

    /// <summary>작성자 포함 상세 조회</summary>
    Task<Domain.Entities.Video?> GetWithUserAsync(int id);

    /// <summary>화면에 보이는 순서대로 받은 id 목록에 맞춰 SortOrder 재배치</summary>
    Task ReorderAsync(IReadOnlyList<int> orderedIds);
}

public interface IClubRepository : IRepository<Domain.Entities.Club>
{
    Task<(List<Domain.Entities.Club> Clubs, int Total)> GetPagedAsync(
        string? state, int page, int pageSize);
    Task<Domain.Entities.Club?> GetWithMembersAsync(int id);
}

public interface ITournamentRepository : IRepository<Domain.Entities.Tournament>
{
    Task<(List<Domain.Entities.Tournament> Tournaments, int Total)> GetPagedAsync(
        string? state, int page, int pageSize);
}
public interface ICourtRepository  : IRepository<Domain.Entities.Court>  
{
    Task<IEnumerable<Domain.Entities.Court>> GetAllAsync();
    Task<Domain.Entities.Court?> GetByIdAsync(int id);
    Task<(List<Domain.Entities.Court> Courts, int Total)> GetPagedAsync(string? state, int page, int pageSize);
}