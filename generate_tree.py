import os

def generate_tree(dir_path, depth_limit=3, prefix=""):
    items = sorted(os.listdir(dir_path))
    # Exclude certain directories
    items = [i for i in items if i not in ['node_modules', '.git', 'build', 'dist', '.next', '.vercel', '__pycache__']]
    
    lines = []
    for i, item in enumerate(items):
        path = os.path.join(dir_path, item)
        is_last = (i == len(items) - 1)
        connector = "└── " if is_last else "├── "
        lines.append(f"{prefix}{connector}{item}")
        
        if os.path.isdir(path) and depth_limit > 1:
            extension = "    " if is_last else "│   "
            lines.extend(generate_tree(path, depth_limit - 1, prefix + extension))
    return lines

if __name__ == "__main__":
    project_root = "/Users/felipevicencio/Desktop/Booster-2.0"
    tree_lines = generate_tree(project_root, depth_limit=3)
    with open(os.path.join(project_root, "Project_Tree.txt"), "w") as f:
        f.write(f"{os.path.basename(project_root)}/\n")
        f.write("\n".join(tree_lines))
        f.write("\n")
