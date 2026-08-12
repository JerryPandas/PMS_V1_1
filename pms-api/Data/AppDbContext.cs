using Microsoft.EntityFrameworkCore;
using ProjectManagement.Models;

namespace ProjectManagement.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<ProjectMember> ProjectMembers => Set<ProjectMember>();
    public DbSet<SubItem> SubItems => Set<SubItem>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<Attachment> Attachments => Set<Attachment>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // User
        modelBuilder.Entity<User>(e => {
            e.HasIndex(u => u.Username).IsUnique();
            e.HasIndex(u => u.Email).IsUnique();
        });

        // Project
        modelBuilder.Entity<Project>(e => {
            e.HasIndex(p => p.ProjectNo).IsUnique();
            e.HasOne(p => p.Manager)
             .WithMany(u => u.ManagedProjects)
             .HasForeignKey(p => p.ManagerId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ProjectMember
        modelBuilder.Entity<ProjectMember>(e => {
            e.HasIndex(pm => new { pm.ProjectId, pm.UserId }).IsUnique();
            e.HasOne(pm => pm.Project).WithMany(p => p.Members).HasForeignKey(pm => pm.ProjectId);
            e.HasOne(pm => pm.User).WithMany(u => u.ProjectMemberships).HasForeignKey(pm => pm.UserId);
        });

        // SubItem
        modelBuilder.Entity<SubItem>(e => {
            e.HasOne(s => s.Project).WithMany(p => p.SubItems).HasForeignKey(s => s.ProjectId);
            e.HasOne(s => s.Assignee).WithMany(u => u.AssignedSubItems)
             .HasForeignKey(s => s.AssigneeId).OnDelete(DeleteBehavior.SetNull);
        });

        // Comment
        modelBuilder.Entity<Comment>(e => {
            e.HasOne(c => c.SubItem).WithMany(s => s.Comments).HasForeignKey(c => c.SubItemId);
            e.HasOne(c => c.Author).WithMany(u => u.Comments)
             .HasForeignKey(c => c.AuthorId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Notification>(e => {
            e.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });
            e.HasOne(n => n.User).WithMany(u => u.Notifications)
             .HasForeignKey(n => n.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(n => n.ActorUser).WithMany()
             .HasForeignKey(n => n.ActorUserId).OnDelete(DeleteBehavior.NoAction);
        });

        // Seed admin user
        modelBuilder.Entity<User>().HasData(new User
        {
            Id = 1,
            Username = "admin",
            PasswordHash = "$2a$12$pAsc5u1kCsCrLqSMLNmqOOdGgJpH/lFRkKKx0HtZUT14uZmFaLwEG",
            Email = "admin@company.com",
            FullName = "System Admin",
            Role = "Admin",
            Department = "IT",
            Position = "Administrator",
            IsActive = true,
            CreatedAt = new DateTime(2024, 1, 1, 0, 0, 0, DateTimeKind.Utc)
        });
    }
}
