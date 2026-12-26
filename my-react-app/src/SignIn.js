// SignIn.js
// Importing the necessary files
import React from "react";
import Button from "@material-ui/core/Button";
import CssBaseline from "@material-ui/core/CssBaseline";
import TextField from "@material-ui/core/TextField";
import MenuItem from "@material-ui/core/MenuItem";
import Select from "@material-ui/core/Select";
import InputLabel from "@material-ui/core/InputLabel";
import Grid from "@material-ui/core/Grid";
import Typography from "@material-ui/core/Typography";
import { makeStyles } from "@material-ui/core/styles";
import Container from "@material-ui/core/Container";
import DeptWomen from "./DeptWomen";
import DeptMen from "./DeptMen";
import Screen1 from "./Screen1";
import Sales from "./Sales";
import Register from "./PersonalInfo";
import CR from "./CR";
import axios from "axios";

// Declaring the useStyles react hook.
const useStyles = makeStyles((theme) => ({
  paper: {
    marginTop: theme.spacing(8),
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
  form: {
    width: "100%", // Fix IE 11 issue.
    marginTop: theme.spacing(1),
  },
  submit: {
    margin: theme.spacing(3, 0, 2),
  },
}));

// SignIn function
function SignIn() {
  const classes = useStyles();
  const [page, setPage] = React.useState("");
  const [user, setUser] = React.useState("Customer");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");

  async function signIn(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { data } = await axios.post("http://localhost:8080/session", {
        user, username, password,
      });
      setPage(data.role);
    } catch {
      setError("Sign-in failed. Check your demo credentials and try again.");
    } finally {
      setPassword("");
      setPending(false);
    }
  }

  if (page === "Customer") return <Screen1 />;
  if (page === "Register") return <Register />;
  if (page === "DeptWomen") return <DeptWomen />;
  if (page === "DeptMen") return <DeptMen />;
  if (page === "SalesTeam") return <Sales />;

  return (
    <Container component="main" maxWidth="xs">
      <CssBaseline />
      <div className={classes.paper}>
        <Typography component="h1" variant="h5">
          Sign in
        </Typography>
        <Typography>Use only a made-up account and a unique demo passphrase.</Typography>
        {error && <Typography role="alert" color="error">{error}</Typography>}
        <form className={classes.form} onSubmit={signIn}>
          <br />
          <Grid item xs={12} sm={4}>
            <InputLabel>User Type</InputLabel>
            <Select
              value={user}
              onChange={(e) => setUser(e.target.value)}
              fullWidth
            >
              <MenuItem value="Customer">Customer</MenuItem>
              <MenuItem value="Staff">Staff</MenuItem>
            </Select>
          </Grid>
          <br />
          <TextField
            variant="outlined"
            margin="normal"
            required
            fullWidth
            id="username"
            label="Username"
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Email Address"
            autoFocus
          />
          <TextField
            variant="outlined"
            margin="normal"
            required
            fullWidth
            name="password"
            label="Demo passphrase"
            value={password}
            type="password"
            id="password"
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
          />
          <br />
          <Button
            fullWidth
            variant="contained"
            color="primary"
            type="submit"
            disabled={pending}
            className={classes.submit}
          >
            Sign In
          </Button>
          <Button
            fullWidth
            variant="contained"
            color="secondary"
            type="button"
            disabled={pending}
            onClick={() => setPage("Register")}
            className={classes.submit}
          >
            Register
          </Button>
        </form>
      </div>
      <CR />
    </Container>
  );
}

// exporting the SignIn function
export default SignIn;
