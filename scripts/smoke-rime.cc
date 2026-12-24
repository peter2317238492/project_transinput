#include <rime_api.h>

#include <iostream>
#include <string>

static std::string read_commit(RimeSessionId session) {
  RIME_STRUCT(RimeCommit, commit);
  if (!RimeGetCommit(session, &commit)) return {};
  std::string text(commit.text);
  RimeFreeCommit(&commit);
  return text;
}

static bool check(const char* schema, const std::string& code,
                  const std::string& expected) {
  const auto session = RimeCreateSession();
  bool handled = session && RimeSelectSchema(session, schema);
  for (char key : code)
    handled = handled && RimeProcessKey(session, key, 0);
  const auto early = read_commit(session);
  handled = handled && RimeProcessKey(session, ' ', 0);
  const auto actual = read_commit(session);
  if (session) RimeDestroySession(session);

  std::cout << schema << " " << code << " + Space -> " << actual << '\n';
  if (handled && early.empty() && actual == expected) return true;
  std::cerr << "Expected " << expected << ", committed before Space: [" << early
            << "], all keys handled: " << handled << '\n';
  return false;
}

int main(int argc, char** argv) {
  if (argc != 3) return 2;
  RIME_STRUCT(RimeTraits, traits);
  traits.app_name = "rime.transinput";
  traits.shared_data_dir = argv[1];
  traits.user_data_dir = argv[2];
  traits.log_dir = "";
  traits.min_log_level = 2;
  RimeSetup(&traits);
  RimeInitialize(&traits);
  RimeDeployerInitialize(&traits);
  bool ok = RimeDeployWorkspace();
  if (ok) {
    ok &= check("transinput_zh", "medianlvbo", "中值滤波");
    ok &= check("transinput_zh", "gaussianlvbo", "高斯滤波");
    ok &= check("transinput_ja", "diannaowotsukau", "パソコンを使う");
    ok &= check("transinput_ja", "gakkouniiku", "学校に行く");
  } else {
    std::cerr << "Rime deployment failed\n";
  }
  RimeFinalize();
  return ok ? 0 : 1;
}
